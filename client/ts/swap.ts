import * as anchor from "@coral-xyz/anchor";
import { getAssociatedTokenAddress, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { setup, getConnection, loadOrCreateKeypair } from "./setup";

(async () => {
  const connection = getConnection();
  const authority = await loadOrCreateKeypair(
    "AUTHORITY_KEYPAIR_PATH",
    connection,
  );
  const user = await loadOrCreateKeypair("USER_KEYPAIR_PATH", connection);
  const {
    program,
    mintAddress,
    poolConfigAccount,
    poolNativeAccount,
    poolTokenAccount,
  } = setup(authority, connection);

  const userTokenAccount = await getAssociatedTokenAddress(
    mintAddress,
    user.publicKey,
  );

  const swapSolValue = 0.5;
  const signature = await program.methods
    .swapToken(new anchor.BN(swapSolValue * anchor.web3.LAMPORTS_PER_SOL))
    .accounts({
      tokenMintAddress: mintAddress,
      authority: authority.publicKey,
      user: user.publicKey,
    })
    .signers([user])
    .rpc();

  console.log("swap signature: ", signature);
})();
