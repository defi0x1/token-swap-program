import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import * as fs from "fs";
import { Swap } from "../../target/types/swap";

// These scripts talk to devnet by default. Override with RPC_URL to point
// them at a different cluster.
export function getConnection(): anchor.web3.Connection {
  const rpcUrl = process.env.RPC_URL ?? anchor.web3.clusterApiUrl("devnet");
  return new anchor.web3.Connection(rpcUrl);
}

/**
 * Loads a keypair from the file path in the given environment variable, or
 * generates a fresh one funded via airdrop when the variable is unset. This
 * keeps private keys out of the repo: set e.g. AUTHORITY_KEYPAIR_PATH to a
 * local keypair file to use a persistent identity, or leave it unset to get
 * an ephemeral wallet (localnet/devnet only -- mainnet has no airdrops).
 */
export async function loadOrCreateKeypair(
  envVar: string,
  connection: anchor.web3.Connection,
  airdropSol = 10,
): Promise<anchor.web3.Keypair> {
  const keypairPath = process.env[envVar];
  if (keypairPath) {
    const secret = JSON.parse(fs.readFileSync(keypairPath, "utf-8"));
    return anchor.web3.Keypair.fromSecretKey(new Uint8Array(secret));
  }

  const keypair = anchor.web3.Keypair.generate();
  const sig = await connection.requestAirdrop(
    keypair.publicKey,
    airdropSol * anchor.web3.LAMPORTS_PER_SOL,
  );
  await connection.confirmTransaction(sig);
  return keypair;
}

export function setup(
  authority: anchor.web3.Keypair,
  connection: anchor.web3.Connection = getConnection(),
) {
  const mintAddress = new anchor.web3.PublicKey(
    "HVTEudbUMJaMRzCnQ2fo1cq6vL9gqHD9mYbvYhfkmQuh",
  );
  const idl = require("../../target/idl/swap.json");
  const wallet = new anchor.Wallet(authority);
  const provider = new anchor.AnchorProvider(connection, wallet, {
    commitment: "processed",
  });

  // Anchor 0.30+ embeds the program address in the IDL itself (idl.address),
  // so it no longer needs to be passed separately here.
  const program = new anchor.Program(idl, provider) as Program<Swap>;
  const poolConfigAccount = anchor.web3.PublicKey.findProgramAddressSync(
    [
      Buffer.from("pool_config_account_seed"),
      authority.publicKey.toBuffer(),
      mintAddress.toBuffer(),
    ],
    program.programId,
  )[0];

  const poolTokenAccount = anchor.web3.PublicKey.findProgramAddressSync(
    [
      Buffer.from("pool_token_account_seed"),
      authority.publicKey.toBuffer(),
      mintAddress.toBuffer(),
      poolConfigAccount.toBuffer(),
    ],
    program.programId,
  )[0];

  const poolNativeAccount = anchor.web3.PublicKey.findProgramAddressSync(
    [
      Buffer.from("pool_native_account_seed"),
      authority.publicKey.toBuffer(),
      mintAddress.toBuffer(),
      poolConfigAccount.toBuffer(),
    ],
    program.programId,
  )[0];

  return {
    program,
    mintAddress,
    poolConfigAccount,
    poolNativeAccount,
    poolTokenAccount,
  };
}

export function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Minimal decimal <-> raw base-unit conversion, replacing the
// @ethersproject/units dependency that was only used for this. Safe for the
// amounts used in these scripts (well within Number.MAX_SAFE_INTEGER).
export function toRawAmount(amount: number, decimals: number): number {
  return Math.round(amount * 10 ** decimals);
}

export function fromRawAmount(
  rawAmount: number | string,
  decimals: number,
): string {
  return (Number(rawAmount) / 10 ** decimals).toString();
}
