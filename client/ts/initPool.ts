import * as anchor from "@coral-xyz/anchor";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import {
  setup,
  delay,
  getConnection,
  loadOrCreateKeypair,
  toRawAmount,
} from "./setup";

(async () => {
  const connection = getConnection();
  const authority = await loadOrCreateKeypair(
    "AUTHORITY_KEYPAIR_PATH",
    connection,
  );
  const masterAuthority = await loadOrCreateKeypair(
    "MASTER_AUTHORITY_KEYPAIR_PATH",
    connection,
  );

  const TOKEN_PRICE = 10; // rate 1 SOL -> 10 TOKEN
  const decimals = 6;
  const {
    program,
    mintAddress,
    poolConfigAccount,
    poolNativeAccount,
    poolTokenAccount,
  } = setup(authority, connection);
  const rawAmount = toRawAmount(TOKEN_PRICE, decimals);
  const signature = await program.methods
    .initInstruction(new anchor.BN(rawAmount))
    .accounts({
      tokenMintAddress: mintAddress,
      authority: authority.publicKey,
      masterAuthority: masterAuthority.publicKey,
    })
    .rpc();

  console.log("signature: ", signature);

  await delay(30000);
  const poolConfigAccountData =
    await program.account.poolConfigAccount.fetch(poolConfigAccount);

  console.log("Pool config data: ", {
    poolConfigAccount: poolConfigAccount.toString(),
    poolNativeAccount: poolConfigAccountData.poolNativeAccount.toString(),
    poolTokenAccount: poolConfigAccountData.poolTokenAccount.toString(),
    masterAuthority: poolConfigAccountData.masterAuthority.toString(),
    price: Number(poolConfigAccountData.tokenPrice),
  });
})();
