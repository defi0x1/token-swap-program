use anchor_lang::prelude::*;

#[event]
pub struct SwapEvent {
    pub pool_config_account: Pubkey,
    pub user: Pubkey,
    pub lamport_amount: u64,
    pub token_amount: u64,
}

#[event]
pub struct AddLiquidEvent {
    pub pool_config_account: Pubkey,
    pub depositor: Pubkey,
    pub amount: u64,
}

#[event]
pub struct WithdrawTokenEvent {
    pub pool_config_account: Pubkey,
    pub master_authority: Pubkey,
    pub amount: u64,
}

#[event]
pub struct WithdrawNativeEvent {
    pub pool_config_account: Pubkey,
    pub master_authority: Pubkey,
    pub lamports: u64,
}
