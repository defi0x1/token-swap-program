import * as anchor from "@coral-xyz/anchor";
import {
  getAccount,
  getAssociatedTokenAddress,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  setup,
  delay,
  getConnection,
  loadOrCreateKeypair,
  toRawAmount,
  fromRawAmount,
} from "./setup";

(async () => {
  const connection = getConnection();
  const authority = await loadOrCreateKeypair(
    "AUTHORITY_KEYPAIR_PATH",
    connection,
  );

  const addLiquidAmount = 1000;
  const decimals = 6;
  const { program, mintAddress, poolConfigAccount, poolTokenAccount } = setup(
    authority,
    connection,
  );
  const depositorTokenAccount = await getAssociatedTokenAddress(
    mintAddress,
    authority.publicKey,
  );
  const rawAmount = toRawAmount(addLiquidAmount, decimals);
  const signature = await program.methods
    .addLiquidInstruction(new anchor.BN(rawAmount))
    .accounts({
      tokenMintAddress: mintAddress,
      authority: authority.publicKey,
      depositorTokenAccount: depositorTokenAccount,
      depositor: authority.publicKey, // reuse authority as a depositor to liquid pool
    })
    .rpc();

  console.log("add liquid signature: ", signature);
  await delay(2000);
  const info = await getAccount(program.provider.connection, poolTokenAccount);
  console.log(
    "pool balance: ",
    fromRawAmount(info.amount.toString(), decimals),
  );
})();
