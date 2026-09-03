use crate::error::CustomError;

use anchor_lang::prelude::*;
use anchor_spl::token::{InitializeAccount, Transfer};

// token_price is expressed as the number of base token units paid out per
// whole SOL (LAMPORTS_PER_SOL lamports). Multiplying before dividing keeps
// the intermediate value as precise as u64 allows; both operations are
// checked so an overflow surfaces as a program error instead of panicking.
pub fn calculate_token_amount(
    token_price: u64,
    lamport_amount: u64,
    lamports_per_sol: u64,
) -> Result<u64> {
    let scaled = token_price
        .checked_mul(lamport_amount)
        .ok_or(CustomError::MathOverflow)?;
    let token_amount = scaled
        .checked_div(lamports_per_sol)
        .ok_or(CustomError::MathOverflow)?;
    Ok(token_amount)
}

pub fn transfer_native_pda_to_account<'info>(
    escrow_vault: AccountInfo<'info>,
    receive_account: AccountInfo<'info>,
    amount: u64,
) -> Result<()> {
    if **escrow_vault.try_borrow_lamports()? < amount {
        return Err(CustomError::InsufficientFunds.into());
    }
    **escrow_vault.try_borrow_mut_lamports()? -= amount;
    **receive_account.try_borrow_mut_lamports()? += amount;
    Ok(())
}

pub fn transfer_native_to_account<'info>(
    sender: AccountInfo<'info>,
    receiver: AccountInfo<'info>,
    amount: u64,
    system_program: AccountInfo<'info>,
    seeds: Option<&[&[&[u8]]]>,
) -> Result<()> {
    let transfer_sol_instruction = anchor_lang::system_program::Transfer {
        from: sender.to_account_info(),
        to: receiver.to_account_info(),
    };
    match seeds {
        Some(seeds) => {
            let cpi_ctx_sol = CpiContext::new_with_signer(
                system_program.to_account_info(),
                transfer_sol_instruction,
                seeds,
            );
            anchor_lang::system_program::transfer(cpi_ctx_sol, amount)?;
        }
        None => {
            let cpi_ctx_sol =
                CpiContext::new(system_program.to_account_info(), transfer_sol_instruction);
            anchor_lang::system_program::transfer(cpi_ctx_sol, amount)?;
        }
    }
    Ok(())
}

// transfer fungible token & nft token
pub fn transfer_token_to_account<'info>(
    sender: AccountInfo<'info>,
    receiver: AccountInfo<'info>,
    authority: AccountInfo<'info>,
    amount: u64,
    token_program: AccountInfo<'info>,
    seeds: Option<&[&[&[u8]]]>,
) -> Result<()> {
    let transfer_instruction_account = Transfer {
        from: sender.to_account_info(),
        to: receiver.to_account_info(),
        authority: authority.to_account_info(),
    };
    let cpi_ctx = match seeds {
        Some(seeds) => CpiContext::new_with_signer(
            token_program.to_account_info(),
            transfer_instruction_account,
            seeds,
        ),
        None => CpiContext::new(
            token_program.to_account_info(),
            transfer_instruction_account,
        ),
    };
    anchor_spl::token::transfer(cpi_ctx, amount)?;
    Ok(())
}

pub fn create_account<'info>(
    from_pubkey: AccountInfo<'info>,
    to_pubkey: AccountInfo<'info>,
    space: usize,
    signers_seeds: &[&[&[u8]]],
    program: AccountInfo<'info>,
    rent: Sysvar<'info, Rent>,
) -> Result<()> {
    let lamports = rent.minimum_balance(space);
    anchor_lang::solana_program::program::invoke_signed(
        &anchor_lang::solana_program::system_instruction::create_account(
            from_pubkey.key,
            to_pubkey.key,
            lamports,
            space as u64,
            &program.key(),
        ),
        &[from_pubkey, to_pubkey, program],
        signers_seeds,
    )?;
    Ok(())
}

pub fn initialize_token_account<'info>(
    account: AccountInfo<'info>,
    mint: AccountInfo<'info>,
    authority: AccountInfo<'info>,
    token_program: AccountInfo<'info>,
    rent: Sysvar<'info, Rent>,
) -> Result<()> {
    let cpi_accounts = InitializeAccount {
        account: account.to_account_info(),
        mint,
        authority: authority.to_account_info(),
        rent: rent.to_account_info(),
    };

    let cpi_program = token_program.to_account_info();
    let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
    anchor_spl::token::initialize_account(cpi_ctx)?;
    Ok(())
}

pub fn close_token_account<'info>(
    account: AccountInfo<'info>,
    destination: AccountInfo<'info>,
    authority: AccountInfo<'info>,
    signers_seeds: &[&[&[u8]]],
    token_program: AccountInfo<'info>,
) -> Result<()> {
    let cpi_accounts = anchor_spl::token::CloseAccount {
        account: account.to_account_info(),
        destination: destination.to_account_info(),
        authority: authority.to_account_info(),
    };
    let cpi_ctx =
        CpiContext::new_with_signer(token_program.to_account_info(), cpi_accounts, signers_seeds);
    anchor_spl::token::close_account(cpi_ctx)?;
    Ok(())
}

pub fn close_native_account<'info>(
    from_pubkey: AccountInfo<'info>,
    to_pubkey: AccountInfo<'info>,
    signers_seeds: &[&[&[u8]]],
    system_program: AccountInfo<'info>,
) -> Result<()> {
    anchor_lang::solana_program::program::invoke_signed(
        &anchor_lang::solana_program::system_instruction::transfer(
            from_pubkey.key,
            to_pubkey.key,
            from_pubkey.lamports(),
        ),
        &[
            from_pubkey.to_account_info(),
            to_pubkey.to_account_info(),
            system_program.to_account_info(),
        ],
        signers_seeds,
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const LAMPORTS_PER_SOL: u64 = 1_000_000_000;

    #[test]
    fn computes_token_amount_for_one_sol() {
        // price = 10 tokens (6 decimals) per SOL, swapping exactly 1 SOL
        let token_price = 10 * 1_000_000;
        let amount =
            calculate_token_amount(token_price, LAMPORTS_PER_SOL, LAMPORTS_PER_SOL).unwrap();
        assert_eq!(amount, token_price);
    }

    #[test]
    fn rounds_down_in_favor_of_the_pool() {
        // 3 lamports at a price of 1 does not divide evenly by LAMPORTS_PER_SOL;
        // the trader should never receive more than the exact fractional amount.
        let amount = calculate_token_amount(1, 3, LAMPORTS_PER_SOL).unwrap();
        assert_eq!(amount, 0);
    }

    #[test]
    fn zero_lamports_yields_zero_tokens() {
        let amount = calculate_token_amount(10 * 1_000_000, 0, LAMPORTS_PER_SOL).unwrap();
        assert_eq!(amount, 0);
    }

    #[test]
    fn errors_instead_of_panicking_on_overflow() {
        let result = calculate_token_amount(u64::MAX, u64::MAX, LAMPORTS_PER_SOL);
        assert!(result.is_err());
    }
}
