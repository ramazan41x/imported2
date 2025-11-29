import * as bip39 from 'bip39';

const TRON_BIP44_PATH = "m/44'/195'/0'/0"; // TRON's BIP44 path

// Network Configuration - Dinamik olarak değişebilir
let USE_TESTNET = true; // true = Nile Testnet, false = Mainnet
const MAINNET_HOST = 'https://api.trongrid.io';
const TESTNET_HOST = 'https://nile.trongrid.io'; // Nile Testnet
const MAINNET_EXPLORER = 'https://tronscan.org';
const TESTNET_EXPLORER = 'https://nile.tronscan.org';

// USDT Contract Addresses
const USDT_MAINNET = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'; // USDT TRC20 Mainnet
const USDT_TESTNET = 'TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf'; // USDT TRC20 Testnet (Nile)

// Get current network config
export function getNetworkConfig() {
  return {
    isTestnet: USE_TESTNET,
    host: USE_TESTNET ? TESTNET_HOST : MAINNET_HOST,
    usdtContract: USE_TESTNET ? USDT_TESTNET : USDT_MAINNET,
    explorer: USE_TESTNET ? TESTNET_EXPLORER : MAINNET_EXPLORER,
    networkName: USE_TESTNET ? 'Nile Testnet' : 'Mainnet',
  };
}

// Set network (for switching)
export function setNetwork(isTestnet: boolean) {
  USE_TESTNET = isTestnet;
}

export interface WalletInfo {
  mnemonic: string;
  privateKey: string;
  address: string;
}

export interface DerivedWallet {
  index: number;
  address: string;
  privateKey: string;
  path: string;
  trxBalance?: number;
  usdtBalance?: number;
}

export interface WalletBalance {
  trx: number;
  usdt: number;
}

export interface TransferResult {
  success: boolean;
  txid?: string;
  error?: string;
  fromAddress: string;
  toAddress: string;
  amount: number;
  type: 'TRX' | 'USDT';
}

// Generate a new wallet with mnemonic
export function generateWallet(): WalletInfo {
  const mnemonic = bip39.generateMnemonic(128); // 12 words
  return importWalletFromMnemonic(mnemonic);
}

// Import wallet from mnemonic
export function importWalletFromMnemonic(mnemonic: string): WalletInfo {
  if (!bip39.validateMnemonic(mnemonic)) {
    throw new Error('Invalid mnemonic phrase');
  }

  const config = getNetworkConfig();
  const TronWeb = require('tronweb');
  const tronWeb = new TronWeb({
    fullHost: config.host,
  });
  
  // Use TronWeb's built-in mnemonic to address conversion
  const path = `${TRON_BIP44_PATH}/0`;
  const wallet = TronWeb.fromMnemonic(mnemonic, path);
  
  return {
    mnemonic,
    privateKey: wallet.privateKey,
    address: wallet.address,
  };
}

// Import wallet from private key
export function importWalletFromPrivateKey(privateKey: string): Omit<WalletInfo, 'mnemonic'> {
  const config = getNetworkConfig();
  const TronWeb = require('tronweb');
  
  // Clean private key
  const cleanPrivateKey = privateKey.trim().startsWith('0x') 
    ? privateKey.trim().slice(2) 
    : privateKey.trim();
  
  // Validate private key length
  if (cleanPrivateKey.length !== 64) {
    throw new Error('Invalid private key length. Must be 64 characters');
  }
  
  const tronWeb = new TronWeb({
    fullHost: config.host,
  });
  
  try {
    const address = tronWeb.address.fromPrivateKey(cleanPrivateKey);
    
    return {
      privateKey: cleanPrivateKey,
      address,
    };
  } catch (error: any) {
    throw new Error('Invalid private key: ' + error.message);
  }
}

// Derive multiple addresses from mnemonic
export function deriveAddresses(
  mnemonic: string,
  startIndex: number,
  count: number
): DerivedWallet[] {
  if (!bip39.validateMnemonic(mnemonic)) {
    throw new Error('Invalid mnemonic phrase');
  }

  const TronWeb = require('tronweb');
  const wallets: DerivedWallet[] = [];

  for (let i = startIndex; i < startIndex + count; i++) {
    const path = `${TRON_BIP44_PATH}/${i}`;
    
    try {
      const wallet = TronWeb.fromMnemonic(mnemonic, path);
      
      wallets.push({
        index: i,
        address: wallet.address,
        privateKey: wallet.privateKey,
        path,
      });
    } catch (error) {
      console.error(`Error deriving wallet at index ${i}:`, error);
      continue;
    }
  }

  return wallets;
}

// Get wallet balance (TRX and USDT)
export async function getWalletBalance(address: string): Promise<WalletBalance> {
  try {
    const config = getNetworkConfig();
    const TronWeb = require('tronweb');
    const tronWeb = new TronWeb({
      fullHost: config.host,
    });

    console.log(`Fetching balance for ${address} from ${config.host}`);

    // Get TRX balance
    const trxBalance = await tronWeb.trx.getBalance(address);
    const trxInTRX = trxBalance / 1_000_000; // Convert from SUN to TRX
    
    console.log(`TRX Balance: ${trxInTRX} TRX`);

    // Get USDT balance (TRC20)
    let usdtBalance = 0;
    try {
      // Validate and set address
      if (!tronWeb.isAddress(address)) {
        console.error('Invalid address format:', address);
        usdtBalance = 0;
      } else {
        // Set default address for TronWeb instance
        tronWeb.setAddress(address);
        
        const contract = await tronWeb.contract().at(config.usdtContract);
        const usdtBalanceRaw = await contract.methods.balanceOf(address).call();
        usdtBalance = Number(usdtBalanceRaw) / 1_000_000; // USDT has 6 decimals
        console.log(`USDT Balance: ${usdtBalance} USDT (Contract: ${config.usdtContract})`);
      }
    } catch (error) {
      console.log('USDT balance fetch failed:', error);
      usdtBalance = 0;
    }

    return {
      trx: trxInTRX,
      usdt: usdtBalance,
    };
  } catch (error) {
    console.error('Error fetching balance for', address, ':', error);
    return {
      trx: 0,
      usdt: 0,
    };
  }
}

// Transfer TRX from one wallet to another
export async function transferTRX(
  fromPrivateKey: string,
  toAddress: string,
  amount: number
): Promise<TransferResult> {
  try {
    const config = getNetworkConfig();
    const TronWeb = require('tronweb');
    
    // Clean private key (remove 0x prefix if exists)
    const cleanPrivateKey = fromPrivateKey.startsWith('0x') 
      ? fromPrivateKey.slice(2) 
      : fromPrivateKey;
    
    console.log('Transfer TRX - Network:', config.host);
    console.log('Private key length:', cleanPrivateKey.length);
    
    const tronWeb = new TronWeb({
      fullHost: config.host,
      privateKey: cleanPrivateKey,
    });

    const fromAddress = tronWeb.address.fromPrivateKey(cleanPrivateKey);
    console.log('From address:', fromAddress);

    // Check balance
    const balance = await tronWeb.trx.getBalance(fromAddress);
    const balanceInTRX = balance / 1_000_000;

    if (balanceInTRX < amount) {
      return {
        success: false,
        error: `Yetersiz bakiye. Mevcut: ${balanceInTRX.toFixed(2)} TRX`,
        fromAddress,
        toAddress,
        amount,
        type: 'TRX',
      };
    }

    // Minimum 1 TRX bırak (işlem ücretleri için)
    if (balanceInTRX - amount < 1) {
      return {
        success: false,
        error: 'İşlem ücretleri için en az 1 TRX bakiyede kalmalı',
        fromAddress,
        toAddress,
        amount,
        type: 'TRX',
      };
    }

    // Send transaction
    const amountInSun = tronWeb.toSun(amount);
    const transaction = await tronWeb.trx.sendTransaction(toAddress, amountInSun);

    if (transaction.result) {
      return {
        success: true,
        txid: transaction.txid || transaction.transaction?.txID,
        fromAddress,
        toAddress,
        amount,
        type: 'TRX',
      };
    } else {
      return {
        success: false,
        error: 'Transfer başarısız',
        fromAddress,
        toAddress,
        amount,
        type: 'TRX',
      };
    }
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Transfer sırasında hata oluştu',
      fromAddress: '',
      toAddress,
      amount,
      type: 'TRX',
    };
  }
}

// Transfer USDT (TRC20) from one wallet to another
export async function transferUSDT(
  fromPrivateKey: string,
  toAddress: string,
  amount: number
): Promise<TransferResult> {
  try {
    const config = getNetworkConfig();
    const TronWeb = require('tronweb');
    
    // Clean private key (remove 0x prefix if exists)
    const cleanPrivateKey = fromPrivateKey.startsWith('0x') 
      ? fromPrivateKey.slice(2) 
      : fromPrivateKey;
    
    console.log('Transfer USDT - Network:', config.host);
    console.log('USDT Contract:', config.usdtContract);
    
    const tronWeb = new TronWeb({
      fullHost: config.host,
      privateKey: cleanPrivateKey,
    });

    const fromAddress = tronWeb.address.fromPrivateKey(cleanPrivateKey);
    console.log('From address:', fromAddress);

    // Check USDT balance
    const contract = await tronWeb.contract().at(config.usdtContract);
    const usdtBalanceRaw = await contract.balanceOf(fromAddress).call();
    const usdtBalance = Number(usdtBalanceRaw) / 1_000_000;

    if (usdtBalance < amount) {
      return {
        success: false,
        error: `Yetersiz USDT bakiyesi. Mevcut: ${usdtBalance.toFixed(2)} USDT`,
        fromAddress,
        toAddress,
        amount,
        type: 'USDT',
      };
    }

    // Check TRX balance for energy/bandwidth
    const trxBalance = await tronWeb.trx.getBalance(fromAddress);
    const trxInTRX = trxBalance / 1_000_000;

    if (trxInTRX < 5) {
      return {
        success: false,
        error: 'TRC20 transferi için en az 5 TRX gerekli (işlem ücretleri)',
        fromAddress,
        toAddress,
        amount,
        type: 'USDT',
      };
    }

    // Send USDT
    const amountInSmallestUnit = tronWeb.toSun(amount); // USDT has 6 decimals like SUN
    const transaction = await contract.transfer(toAddress, amountInSmallestUnit).send({
      feeLimit: 100_000_000, // 100 TRX max fee
    });

    return {
      success: true,
      txid: transaction,
      fromAddress,
      toAddress,
      amount,
      type: 'USDT',
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'USDT transferi sırasında hata oluştu',
      fromAddress: '',
      toAddress,
      amount,
      type: 'USDT',
    };
  }
}

// Bulk transfer - transfer from multiple wallets to one address
export async function bulkTransfer(
  wallets: Array<{ privateKey: string; address: string }>,
  toAddress: string,
  type: 'TRX' | 'USDT',
  minAmount: number = 0
): Promise<TransferResult[]> {
  const results: TransferResult[] = [];

  for (const wallet of wallets) {
    try {
      // Get balance first
      const balance = await getWalletBalance(wallet.address);
      const availableBalance = type === 'TRX' ? balance.trx : balance.usdt;

      // Skip if balance is below minimum
      if (availableBalance < minAmount) {
        results.push({
          success: false,
          error: `Yetersiz bakiye: ${availableBalance.toFixed(2)} ${type}`,
          fromAddress: wallet.address,
          toAddress,
          amount: 0,
          type,
        });
        continue;
      }

      // Calculate transfer amount (leave some TRX for fees)
      let transferAmount = availableBalance;
      if (type === 'TRX') {
        transferAmount = Math.max(0, availableBalance - 1); // Leave 1 TRX for fees
      }

      if (transferAmount <= 0) {
        results.push({
          success: false,
          error: 'Transfer için yetersiz bakiye',
          fromAddress: wallet.address,
          toAddress,
          amount: 0,
          type,
        });
        continue;
      }

      // Execute transfer
      const result = type === 'TRX'
        ? await transferTRX(wallet.privateKey, toAddress, transferAmount)
        : await transferUSDT(wallet.privateKey, toAddress, transferAmount);

      results.push(result);

      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (error: any) {
      results.push({
        success: false,
        error: error.message || 'Transfer hatası',
        fromAddress: wallet.address,
        toAddress,
        amount: 0,
        type,
      });
    }
  }

  return results;
}

// Distribute - split balance from one wallet to multiple wallets
export async function distributeBalance(
  fromPrivateKey: string,
  toWallets: string[],
  type: 'TRX' | 'USDT',
  amountPerWallet?: number // If not provided, split equally
): Promise<TransferResult[]> {
  const config = getNetworkConfig();
  const results: TransferResult[] = [];
  const TronWeb = require('tronweb');
  
  // Clean private key
  const cleanPrivateKey = fromPrivateKey.startsWith('0x') 
    ? fromPrivateKey.slice(2) 
    : fromPrivateKey;
  
  const tronWeb = new TronWeb({
    fullHost: config.host,
    privateKey: cleanPrivateKey,
  });

  const fromAddress = tronWeb.address.fromPrivateKey(cleanPrivateKey);

  try {
    // Get source balance
    const sourceBalance = await getWalletBalance(fromAddress);
    const availableBalance = type === 'TRX' ? sourceBalance.trx : sourceBalance.usdt;

    if (availableBalance <= 0) {
      return [{
        success: false,
        error: 'Kaynak cüzdanda bakiye yok',
        fromAddress,
        toAddress: '',
        amount: 0,
        type,
      }];
    }

    // Calculate amount per wallet
    let amountToSend: number;
    if (amountPerWallet) {
      amountToSend = amountPerWallet;
    } else {
      // Equal distribution
      if (type === 'TRX') {
        // Reserve TRX for fees (1 TRX per transfer + 1 TRX reserve)
        const totalFeeReserve = toWallets.length + 1;
        amountToSend = Math.max(0, (availableBalance - totalFeeReserve) / toWallets.length);
      } else {
        // USDT - just divide equally
        amountToSend = availableBalance / toWallets.length;
      }
    }

    if (amountToSend <= 0) {
      return [{
        success: false,
        error: 'Dağıtılacak yeterli bakiye yok (işlem ücretleri düşüldükten sonra)',
        fromAddress,
        toAddress: '',
        amount: 0,
        type,
      }];
    }

    // Check if we have enough balance for all transfers
    const totalNeeded = amountToSend * toWallets.length;
    if (type === 'TRX') {
      const totalWithFees = totalNeeded + toWallets.length + 1;
      if (availableBalance < totalWithFees) {
        return [{
          success: false,
          error: `Yetersiz bakiye. Gerekli: ${totalWithFees.toFixed(2)} TRX, Mevcut: ${availableBalance.toFixed(2)} TRX`,
          fromAddress,
          toAddress: '',
          amount: 0,
          type,
        }];
      }
    } else {
      if (availableBalance < totalNeeded) {
        return [{
          success: false,
          error: `Yetersiz USDT. Gerekli: ${totalNeeded.toFixed(2)}, Mevcut: ${availableBalance.toFixed(2)}`,
          fromAddress,
          toAddress: '',
          amount: 0,
          type,
        }];
      }
      
      // Check TRX for fees
      if (sourceBalance.trx < (toWallets.length * 15 + 5)) {
        return [{
          success: false,
          error: `TRC20 işlem ücretleri için yetersiz TRX. Gerekli: ~${toWallets.length * 15} TRX`,
          fromAddress,
          toAddress: '',
          amount: 0,
          type,
        }];
      }
    }

    // Send to each wallet
    for (const toAddress of toWallets) {
      try {
        const result = type === 'TRX'
          ? await transferTRX(fromPrivateKey, toAddress, amountToSend)
          : await transferUSDT(fromPrivateKey, toAddress, amountToSend);

        results.push(result);

        // Small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));
      } catch (error: any) {
        results.push({
          success: false,
          error: error.message || 'Transfer hatası',
          fromAddress,
          toAddress,
          amount: amountToSend,
          type,
        });
      }
    }
  } catch (error: any) {
    return [{
      success: false,
      error: error.message || 'Dağıtım hatası',
      fromAddress,
      toAddress: '',
      amount: 0,
      type,
    }];
  }

  return results;
}

