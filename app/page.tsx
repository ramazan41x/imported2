'use client';

import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { generateWallet, importWalletFromMnemonic, importWalletFromPrivateKey, deriveAddresses, getWalletBalance, transferTRX, transferUSDT, bulkTransfer, distributeBalance, getNetworkConfig, setNetwork, type WalletInfo, type DerivedWallet, type TransferResult } from '@/utils/tronWallet';

export default function Home() {
  const [wallet, setWallet] = useState<WalletInfo | null>(null);
  const [importMnemonic, setImportMnemonic] = useState('');
  const [importPrivateKey, setImportPrivateKey] = useState('');
  const [importMode, setImportMode] = useState<'mnemonic' | 'privatekey'>('mnemonic');
  const [derivedWallets, setDerivedWallets] = useState<DerivedWallet[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPrivateKey, setShowPrivateKey] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [qrCodes, setQrCodes] = useState<{ [key: string]: string }>({});
  const [showQR, setShowQR] = useState<string | null>(null);
  const [loadingBalances, setLoadingBalances] = useState(false);
  const [balances, setBalances] = useState<{ [address: string]: { trx: number; usdt: number } }>({});
  const [showPrivateKeys, setShowPrivateKeys] = useState<Set<number>>(new Set());
  const [copiedPrivateKey, setCopiedPrivateKey] = useState<number | null>(null);
  
  // Transfer states
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferType, setTransferType] = useState<'TRX' | 'USDT'>('TRX');
  const [transferMode, setTransferMode] = useState<'single' | 'bulk' | 'distribute'>('single');
  const [selectedWallet, setSelectedWallet] = useState<DerivedWallet | null>(null);
  const [recipientAddress, setRecipientAddress] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [minBulkAmount, setMinBulkAmount] = useState('1');
  const [transferring, setTransferring] = useState(false);
  const [transferResults, setTransferResults] = useState<TransferResult[]>([]);
  const [selectedWallets, setSelectedWallets] = useState<Set<number>>(new Set());
  const [distributionMode, setDistributionMode] = useState<'equal' | 'custom'>('equal');
  const [customAmountPerWallet, setCustomAmountPerWallet] = useState('');
  const [sourceWallet, setSourceWallet] = useState<DerivedWallet | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [networkConfig, setNetworkConfig] = useState(getNetworkConfig());

  const walletsPerPage = 10;

  // Toggle network
  const handleNetworkToggle = () => {
    const newIsTestnet = !networkConfig.isTestnet;
    setNetwork(newIsTestnet);
    setNetworkConfig(getNetworkConfig());
    
    // Don't clear wallet - just switch network
    // Balances will refresh automatically
    setBalances({}); // Clear balances to force refresh
  };

  // Generate new wallet
  const handleGenerateWallet = () => {
    try {
      setLoading(true);
      setError('');
      const newWallet = generateWallet();
      setWallet(newWallet);
      setDerivedWallets([]);
      setCurrentPage(0);
      setImportMnemonic('');
      setImportPrivateKey('');
    } catch (err) {
      setError('Cüzdan oluşturulurken hata oluştu');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Import wallet from mnemonic
  const handleImportWallet = () => {
    try {
      setLoading(true);
      setError('');
      
      if (importMode === 'mnemonic') {
        const importedWallet = importWalletFromMnemonic(importMnemonic.trim());
        setWallet(importedWallet);
      } else {
        const importedWallet = importWalletFromPrivateKey(importPrivateKey.trim());
        // Private key import doesn't have mnemonic, so can't derive wallets
        setWallet({
          mnemonic: '', // No mnemonic for private key import
          privateKey: importedWallet.privateKey,
          address: importedWallet.address,
        });
      }
      
      setDerivedWallets([]);
      setCurrentPage(0);
      setImportMnemonic('');
      setImportPrivateKey('');
    } catch (err: any) {
      setError(err.message || 'Import hatası');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Load derived wallets for current page (refresh on network change)
  useEffect(() => {
    if (wallet && wallet.mnemonic) {
      const loadWallets = async () => {
        try {
          setLoading(true);
          const startIndex = currentPage * walletsPerPage;
          const derived = deriveAddresses(wallet.mnemonic, startIndex, walletsPerPage);
          setDerivedWallets(derived);
          
          // Load balances for derived wallets (refresh on network change)
          setLoadingBalances(true);
          for (const w of derived) {
            try {
              const balance = await getWalletBalance(w.address);
              console.log(`Wallet ${w.index} (${w.address}):`, balance);
              setBalances(prev => ({
                ...prev,
                [w.address]: balance,
              }));
            } catch (err) {
              console.error(`Balance error for ${w.address}:`, err);
            }
          }
        } catch (err) {
          setError('Alt cüzdanlar yüklenirken hata oluştu');
          console.error(err);
        } finally {
          setLoading(false);
          setLoadingBalances(false);
        }
      };
      
      loadWallets();
    }
  }, [wallet, currentPage, networkConfig]);

  // Load balance for main wallet (refresh on wallet or network change)
  useEffect(() => {
    if (wallet) {
      const loadMainBalance = async () => {
        try {
          const balance = await getWalletBalance(wallet.address);
          console.log('Main wallet balance:', balance);
          setBalances(prev => ({
            ...prev,
            [wallet.address]: balance,
          }));
        } catch (err) {
          console.error('Main wallet balance error:', err);
        }
      };
      loadMainBalance();
    }
  }, [wallet, networkConfig]);

  // Auto-refresh balances every 30 seconds
  useEffect(() => {
    if (!wallet || !autoRefresh) return;

    const refreshInterval = setInterval(async () => {
      console.log('Auto-refreshing balances...');
      
      // Refresh main wallet
      try {
        const mainBalance = await getWalletBalance(wallet.address);
        setBalances(prev => ({ ...prev, [wallet.address]: mainBalance }));
      } catch (err) {
        console.error('Auto-refresh main wallet error:', err);
      }

      // Refresh all visible derived wallets with longer delays
      for (const w of derivedWallets) {
        try {
          const balance = await getWalletBalance(w.address);
          setBalances(prev => ({ ...prev, [w.address]: balance }));
        } catch (err) {
          console.error(`Auto-refresh error for ${w.address}:`, err);
        }
        // Minimal delay between requests
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }, 30000); // 30 seconds

    return () => clearInterval(refreshInterval);
  }, [wallet, derivedWallets, autoRefresh]);

  // Copy to clipboard
  const copyToClipboard = async (text: string, index?: number) => {
    try {
      await navigator.clipboard.writeText(text);
      if (index !== undefined) {
        setCopiedIndex(index);
        setTimeout(() => setCopiedIndex(null), 2000);
      }
    } catch (err) {
      console.error('Kopyalama hatası:', err);
    }
  };

  // Toggle private key visibility
  const togglePrivateKeyVisibility = (index: number) => {
    const newSet = new Set(showPrivateKeys);
    if (newSet.has(index)) {
      newSet.delete(index);
    } else {
      newSet.add(index);
    }
    setShowPrivateKeys(newSet);
  };

  // Copy private key
  const copyPrivateKey = async (privateKey: string, index: number) => {
    try {
      await navigator.clipboard.writeText(privateKey);
      setCopiedPrivateKey(index);
      setTimeout(() => setCopiedPrivateKey(null), 2000);
    } catch (err) {
      console.error('Kopyalama hatası:', err);
    }
  };

  // Generate QR code
  const generateQR = async (address: string) => {
    try {
      const qrDataUrl = await QRCode.toDataURL(address, {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      });
      setQrCodes(prev => ({ ...prev, [address]: qrDataUrl }));
    } catch (err) {
      console.error('QR kod oluşturma hatası:', err);
    }
  };

  // Generate QR codes for main wallet and derived wallets
  useEffect(() => {
    if (wallet) {
      generateQR(wallet.address);
    }
  }, [wallet]);

  useEffect(() => {
    derivedWallets.forEach(w => {
      if (!qrCodes[w.address]) {
        generateQR(w.address);
      }
    });
  }, [derivedWallets]);

  // Format number with decimals
  const formatBalance = (balance: number): string => {
    if (balance === 0) return '0.00';
    if (balance < 0.01) return balance.toFixed(6);
    return balance.toFixed(2);
  };

  // Handle single transfer
  const handleSingleTransfer = async () => {
    if (!selectedWallet || !recipientAddress || !transferAmount) {
      alert('Lütfen tüm alanları doldurun');
      return;
    }

    const amount = parseFloat(transferAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('Geçerli bir miktar girin');
      return;
    }

    setTransferring(true);
    setTransferResults([]);

    try {
      const result = transferType === 'TRX'
        ? await transferTRX(selectedWallet.privateKey, recipientAddress, amount)
        : await transferUSDT(selectedWallet.privateKey, recipientAddress, amount);

      setTransferResults([result]);

      if (result.success) {
        // Refresh balances
        const newBalance = await getWalletBalance(selectedWallet.address);
        setBalances(prev => ({
          ...prev,
          [selectedWallet.address]: newBalance,
        }));
      }
    } catch (error: any) {
      alert('Transfer hatası: ' + error.message);
    } finally {
      setTransferring(false);
    }
  };

  // Handle bulk transfer
  const handleBulkTransfer = async () => {
    if (!recipientAddress) {
      alert('Alıcı adresi girin');
      return;
    }

    const selectedWalletsList = derivedWallets.filter(w => selectedWallets.has(w.index));
    
    if (selectedWalletsList.length === 0) {
      alert('En az bir cüzdan seçin');
      return;
    }

    setTransferring(true);
    setTransferResults([]);

    try {
      const minAmount = parseFloat(minBulkAmount) || 0;
      const results = await bulkTransfer(
        selectedWalletsList.map(w => ({ privateKey: w.privateKey, address: w.address })),
        recipientAddress,
        transferType,
        minAmount
      );

      setTransferResults(results);

      // Refresh balances for all wallets
      for (const wallet of selectedWalletsList) {
        const newBalance = await getWalletBalance(wallet.address);
        setBalances(prev => ({
          ...prev,
          [wallet.address]: newBalance,
        }));
      }
    } catch (error: any) {
      alert('Toplu transfer hatası: ' + error.message);
    } finally {
      setTransferring(false);
    }
  };

  // Toggle wallet selection
  const toggleWalletSelection = (index: number) => {
    const newSelected = new Set(selectedWallets);
    if (newSelected.has(index)) {
      newSelected.delete(index);
    } else {
      newSelected.add(index);
    }
    setSelectedWallets(newSelected);
  };

  // Select all wallets with balance
  const selectAllWithBalance = () => {
    const walletsWithBalance = derivedWallets.filter(w => {
      const balance = balances[w.address];
      if (!balance) return false;
      return transferType === 'TRX' ? balance.trx > 1 : balance.usdt > 0;
    });
    setSelectedWallets(new Set(walletsWithBalance.map(w => w.index)));
  };

  // Handle distribution
  const handleDistribute = async () => {
    if (!sourceWallet) {
      alert('Kaynak cüzdan seçin');
      return;
    }

    const targetWallets = derivedWallets.filter(w => selectedWallets.has(w.index));
    
    if (targetWallets.length === 0) {
      alert('En az bir hedef cüzdan seçin');
      return;
    }

    setTransferring(true);
    setTransferResults([]);

    try {
      const amountPerWallet = distributionMode === 'custom' && customAmountPerWallet
        ? parseFloat(customAmountPerWallet)
        : undefined;

      if (distributionMode === 'custom' && (!amountPerWallet || amountPerWallet <= 0)) {
        alert('Geçerli bir miktar girin');
        setTransferring(false);
        return;
      }

      const results = await distributeBalance(
        sourceWallet.privateKey,
        targetWallets.map(w => w.address),
        transferType,
        amountPerWallet
      );

      setTransferResults(results);

      // Refresh balances for source and all target wallets
      const sourceBalance = await getWalletBalance(sourceWallet.address);
      setBalances(prev => ({
        ...prev,
        [sourceWallet.address]: sourceBalance,
      }));

      for (const wallet of targetWallets) {
        const newBalance = await getWalletBalance(wallet.address);
        setBalances(prev => ({
          ...prev,
          [wallet.address]: newBalance,
        }));
      }
    } catch (error: any) {
      alert('Dağıtım hatası: ' + error.message);
    } finally {
      setTransferring(false);
    }
  };

  // Calculate distribution preview
  const getDistributionPreview = () => {
    if (!sourceWallet || selectedWallets.size === 0) return null;

    const sourceBalance = balances[sourceWallet.address];
    if (!sourceBalance) return null;

    const availableBalance = transferType === 'TRX' ? sourceBalance.trx : sourceBalance.usdt;
    const targetCount = selectedWallets.size;

    if (distributionMode === 'custom' && customAmountPerWallet) {
      const amount = parseFloat(customAmountPerWallet);
      const total = amount * targetCount;
      return {
        perWallet: amount,
        total,
        remaining: availableBalance - total,
      };
    } else {
      // Equal distribution
      let perWallet: number;
      if (transferType === 'TRX') {
        const feeReserve = targetCount + 1;
        perWallet = Math.max(0, (availableBalance - feeReserve) / targetCount);
      } else {
        perWallet = availableBalance / targetCount;
      }
      return {
        perWallet,
        total: perWallet * targetCount,
        remaining: transferType === 'TRX' ? targetCount + 1 : 0,
      };
    }
  };

  return (
    <main className="min-h-screen p-4 md:p-8 lg:p-12">
      <div className="max-w-6xl mx-auto">
        {/* Header with Network Toggle */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <svg className="w-10 h-10 text-tron-red" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5zm0 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6z"/>
              </svg>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-tron-red to-red-600 bg-clip-text text-transparent">
                TRON Wallet Manager
              </h1>
            </div>
            <p className="text-gray-600 dark:text-gray-400">
              HD Cüzdan oluşturun ve yönetin
            </p>
          </div>
          
          {/* Network Toggle - Minimal */}
          <div className="flex items-center gap-3">
            {networkConfig.isTestnet && (
              <a
                href="https://nileex.io/join/getJoinPage"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 px-3 py-1.5 rounded-lg hover:bg-orange-200 dark:hover:bg-orange-900/50 transition-colors"
              >
                Test TRX
              </a>
            )}
            <button
              onClick={handleNetworkToggle}
              className={`text-sm px-4 py-2 rounded-lg font-medium transition-all ${
                networkConfig.isTestnet
                  ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300 hover:bg-yellow-200 dark:hover:bg-yellow-900/50'
                  : 'bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 hover:bg-green-200 dark:hover:bg-green-900/50'
              }`}
            >
              <span className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${networkConfig.isTestnet ? 'bg-yellow-500' : 'bg-green-500'} animate-pulse`}></span>
                {networkConfig.networkName}
              </span>
            </button>
          </div>
        </div>


        {/* Wallet Generation/Import Section */}
        {!wallet && (
          <div className="card mb-8">
            <h2 className="text-2xl font-bold mb-6">Cüzdan İşlemleri</h2>
            
            {/* Generate New Wallet */}
            <div className="mb-8">
              <h3 className="text-xl font-semibold mb-4">Yeni Cüzdan Oluştur</h3>
              <button
                onClick={handleGenerateWallet}
                disabled={loading}
                className="btn-primary w-full md:w-auto flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                {loading ? 'Oluşturuluyor...' : 'Rastgele Cüzdan Oluştur'}
              </button>
            </div>

            {/* Import Wallet */}
            <div className="border-t dark:border-gray-700 pt-8">
              <h3 className="text-xl font-semibold mb-4">Cüzdan İçe Aktar</h3>
              
              {/* Import Mode Selection */}
              <div className="flex gap-3 mb-4">
                <button
                  onClick={() => setImportMode('mnemonic')}
                  className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-colors ${
                    importMode === 'mnemonic'
                      ? 'bg-tron-red text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  Mnemonic (12 Kelime)
                </button>
                <button
                  onClick={() => setImportMode('privatekey')}
                  className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-colors ${
                    importMode === 'privatekey'
                      ? 'bg-tron-red text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  Private Key
                </button>
              </div>
              
              {importMode === 'mnemonic' ? (
                <>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    12 kelimelik mnemonic kodunuzu girin (boşluklarla ayrılmış)
                  </p>
                  <textarea
                    value={importMnemonic}
                    onChange={(e) => setImportMnemonic(e.target.value)}
                    placeholder="word1 word2 word3 ..."
                    rows={3}
                    className="input-field mb-4"
                  />
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                    64 karakterlik private key'inizi girin (0x öneki opsiyonel)
                  </p>
                  <input
                    type="text"
                    value={importPrivateKey}
                    onChange={(e) => setImportPrivateKey(e.target.value)}
                    placeholder="64 karakterlik private key..."
                    className="input-field mb-4"
                  />
                  <p className="text-xs text-yellow-600 dark:text-yellow-400 mb-4">
                    ⚠️ Private key ile import edildiğinde sadece ana cüzdan görünür, alt cüzdanlar türetilemez.
                  </p>
                </>
              )}
              
              <button
                onClick={handleImportWallet}
                disabled={loading || (importMode === 'mnemonic' ? !importMnemonic.trim() : !importPrivateKey.trim())}
                className="btn-secondary w-full md:w-auto flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                </svg>
                {loading ? 'İçe Aktarılıyor...' : 'Cüzdanı İçe Aktar'}
              </button>
            </div>

            {error && (
              <div className="mt-4 p-4 bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-200 rounded-lg">
                {error}
              </div>
            )}
          </div>
        )}

        {/* Wallet Info Display */}
        {wallet && (
          <div className="space-y-8">
            {/* Main Wallet Info */}
            <div className="card">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Ana Cüzdan Bilgileri</h2>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      if (!wallet) return;
                      setLoadingBalances(true);
                      try {
                        const mainBalance = await getWalletBalance(wallet.address);
                        setBalances(prev => ({ ...prev, [wallet.address]: mainBalance }));
                      } catch (err) {
                        console.error('Refresh error:', err);
                      } finally {
                        setLoadingBalances(false);
                      }
                    }}
                    disabled={loadingBalances}
                    className="text-sm bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-900/50 px-3 py-2 rounded-lg transition-colors flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    {loadingBalances ? 'Yenileniyor...' : 'Bakiyeyi Yenile'}
                  </button>
                  <button
                    onClick={() => window.open(window.location.href, '_blank')}
                    className="text-sm bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
                    title="Yeni sekmede yeni cüzdan"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    Yeni Cüzdan
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {/* Mnemonic - Only show if exists */}
                {wallet.mnemonic && (
                <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                    Mnemonic (Gizli Kelimeler)
                  </label>
                  <div className="relative">
                    <div className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-400 dark:border-yellow-600 rounded-lg p-4">
                      <p className="font-mono text-sm break-all">{wallet.mnemonic}</p>
                    </div>
                    <button
                      onClick={() => copyToClipboard(wallet.mnemonic)}
                      className="absolute top-2 right-2 bg-white dark:bg-gray-800 p-2 rounded shadow hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                      title="Kopyala"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                  </div>
                  <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-2 flex items-start gap-2">
                    <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Bu kelimeleri güvenli bir yerde saklayın. Bu kelimeleri kaybederseniz cüzdanınıza erişemezsiniz!
                  </p>
                </div>
                )}

                {/* Address */}
                <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <svg className="w-5 h-5 text-tron-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Adres
                  </label>
                  <div className="space-y-3">
                    <div className="flex gap-4">
                      <div className="relative flex-1">
                        <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                          <p className="font-mono text-sm break-all">{wallet.address}</p>
                        </div>
                        <div className="absolute top-2 right-2 flex gap-2">
                          <button
                            onClick={() => setShowQR(showQR === wallet.address ? null : wallet.address)}
                            className="bg-white dark:bg-gray-800 p-2 rounded shadow hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                            title="QR Kodu Göster"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                            </svg>
                          </button>
                          <button
                            onClick={() => copyToClipboard(wallet.address)}
                            className="bg-white dark:bg-gray-800 p-2 rounded shadow hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                            title="Kopyala"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                        </div>
                      </div>
                      {showQR === wallet.address && qrCodes[wallet.address] && (
                        <div className="bg-white p-3 rounded-lg shadow-lg">
                          <img src={qrCodes[wallet.address]} alt="QR Code" className="w-32 h-32" />
                        </div>
                      )}
                    </div>
                    
                    {/* Balance Display */}
                    {balances[wallet.address] && (
                      <div className="flex gap-3">
                        <div className="flex-1 bg-gradient-to-br from-tron-red to-red-700 text-white rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-1">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 11H9v-2h2v2zm0-4H9V5h2v4z"/>
                            </svg>
                            <span className="text-xs font-semibold opacity-90">TRX</span>
                          </div>
                          <p className="text-lg font-bold">{formatBalance(balances[wallet.address].trx)}</p>
                        </div>
                        <div className="flex-1 bg-gradient-to-br from-green-500 to-green-700 text-white rounded-lg p-3">
                          <div className="flex items-center gap-2 mb-1">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"/>
                            </svg>
                            <span className="text-xs font-semibold opacity-90">USDT</span>
                          </div>
                          <p className="text-lg font-bold">{formatBalance(balances[wallet.address].usdt)}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Private Key */}
                <div>
                  <label className="block text-sm font-semibold mb-2 text-gray-700 dark:text-gray-300 flex items-center gap-2">
                    <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    Private Key
                  </label>
                  <div className="relative">
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                      <p className="font-mono text-sm break-all">
                        {showPrivateKey ? wallet.privateKey : '•'.repeat(64)}
                      </p>
                    </div>
                    <div className="absolute top-2 right-2 flex gap-2">
                      <button
                        onClick={() => setShowPrivateKey(!showPrivateKey)}
                        className="bg-white dark:bg-gray-800 p-2 rounded shadow hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                        title={showPrivateKey ? 'Gizle' : 'Göster'}
                      >
                        {showPrivateKey ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                      {showPrivateKey && (
                        <button
                          onClick={() => copyToClipboard(wallet.privateKey)}
                          className="bg-white dark:bg-gray-800 p-2 rounded shadow hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                          title="Kopyala"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-red-600 dark:text-red-400 mt-2 flex items-start gap-2">
                    <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Private key'inizi asla kimseyle paylaşmayın!
                  </p>
                </div>

                {/* Transfer Button for Main Wallet */}
                <div className="border-t dark:border-gray-700 pt-4">
                  <button
                    onClick={() => {
                      setSelectedWallet({
                        index: -1,
                        address: wallet.address,
                        privateKey: wallet.privateKey,
                        path: wallet.mnemonic ? "m/44'/195'/0'/0/0" : "imported",
                      });
                      setShowTransferModal(true);
                      setTransferMode('single');
                      setTransferResults([]);
                    }}
                    className="btn-primary w-full flex items-center justify-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                    Ana Cüzdandan Transfer Yap
                  </button>
                </div>
              </div>
            </div>

            {/* Derived Wallets - Only show if we have mnemonic */}
            {wallet.mnemonic && (
            <div className="card">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold flex items-center gap-2">
                  <svg className="w-7 h-7 text-tron-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                  Alt Cüzdanlar (HD Wallets)
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => setAutoRefresh(!autoRefresh)}
                    className={`btn-secondary flex items-center gap-2 text-sm ${autoRefresh ? 'bg-green-600 hover:bg-green-700' : ''}`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Otomatik Yenileme: {autoRefresh ? 'Açık' : 'Kapalı'}
                  </button>
                  <button
                    onClick={async () => {
                      if (!wallet) return;
                      setLoadingBalances(true);
                      try {
                        // Refresh main wallet
                        const mainBalance = await getWalletBalance(wallet.address);
                        setBalances(prev => ({ ...prev, [wallet.address]: mainBalance }));
                        
                        // Refresh all derived wallets
                        for (const w of derivedWallets) {
                          const balance = await getWalletBalance(w.address);
                          setBalances(prev => ({ ...prev, [w.address]: balance }));
                        }
                      } catch (err) {
                        console.error('Refresh error:', err);
                      } finally {
                        setLoadingBalances(false);
                      }
                    }}
                    disabled={loadingBalances}
                    className="btn-primary flex items-center gap-2 text-sm"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    {loadingBalances ? 'Yenileniyor...' : 'Şimdi Yenile'}
                  </button>
                  <button
                    onClick={() => {
                      setShowTransferModal(true);
                      setTransferMode('distribute');
                      setTransferResults([]);
                      setSelectedWallets(new Set());
                    }}
                    className="btn-secondary flex items-center gap-2 text-sm"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    Toplu Bölme
                  </button>
                  <button
                    onClick={() => {
                      setShowTransferModal(true);
                      setTransferMode('bulk');
                      setTransferResults([]);
                    }}
                    className="btn-primary flex items-center gap-2 text-sm"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                    </svg>
                    Toplu Transfer
                  </button>
                </div>
              </div>
              
              {loading && (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-tron-red border-t-transparent"></div>
                  <p className="mt-4 text-gray-600 dark:text-gray-400">Yükleniyor...</p>
                </div>
              )}

              {!loading && derivedWallets.length > 0 && (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-max">
                      <thead>
                        <tr className="border-b-2 dark:border-gray-700">
                          <th className="text-center py-3 px-2 text-sm font-semibold text-gray-700 dark:text-gray-300">
                            <input
                              type="checkbox"
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedWallets(new Set(derivedWallets.map(w => w.index)));
                                } else {
                                  setSelectedWallets(new Set());
                                }
                              }}
                              checked={selectedWallets.size === derivedWallets.length && derivedWallets.length > 0}
                              className="w-4 h-4 cursor-pointer"
                            />
                          </th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">#</th>
                          <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">Adres / Private Key</th>
                          <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">TRX</th>
                          <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">USDT</th>
                          <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700 dark:text-gray-300">İşlemler</th>
                        </tr>
                      </thead>
                      <tbody>
                        {derivedWallets.map((derivedWallet, idx) => (
                          <tr key={derivedWallet.index} className="border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                            <td className="py-4 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={selectedWallets.has(derivedWallet.index)}
                                onChange={() => toggleWalletSelection(derivedWallet.index)}
                                className="w-4 h-4 cursor-pointer"
                              />
                            </td>
                            <td className="py-4 px-4">
                              <span className="bg-tron-red text-white px-2 py-1 rounded text-xs font-semibold">
                                #{derivedWallet.index}
                              </span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="space-y-1">
                                {/* Address */}
                                <div className="flex items-center gap-2">
                                  <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                  </svg>
                                  <span className="font-mono text-sm break-all">{derivedWallet.address}</span>
                                </div>
                                
                                {/* Path */}
                                <div className="text-xs text-gray-400 font-mono ml-6">{derivedWallet.path}</div>
                                
                                {/* Private Key */}
                                <div className="flex items-center gap-2 ml-6">
                                  <span className="font-mono text-xs break-all text-gray-600 dark:text-gray-400">
                                    {derivedWallet.privateKey}
                                  </span>
                                  <button
                                    onClick={() => copyPrivateKey(derivedWallet.privateKey, derivedWallet.index)}
                                    className="bg-gray-200 dark:bg-gray-700 p-1 rounded hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors flex-shrink-0"
                                    title="Private Key'i Kopyala"
                                  >
                                    {copiedPrivateKey === derivedWallet.index ? (
                                      <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                      </svg>
                                    ) : (
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                      </svg>
                                    )}
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-4 text-right">
                              {balances[derivedWallet.address] ? (
                                <span className="inline-flex items-center gap-1 bg-red-50 dark:bg-red-900/20 text-tron-red dark:text-red-400 px-2 py-1 rounded font-semibold text-sm">
                                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                    <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 11H9v-2h2v2zm0-4H9V5h2v4z"/>
                                  </svg>
                                  {formatBalance(balances[derivedWallet.address].trx)}
                                </span>
                              ) : (
                                <span className="text-gray-400 text-sm">Yükleniyor...</span>
                              )}
                            </td>
                            <td className="py-4 px-4 text-right">
                              {balances[derivedWallet.address] ? (
                                <span className="inline-flex items-center gap-1 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 px-2 py-1 rounded font-semibold text-sm">
                                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M4 4a2 2 0 00-2 2v4a2 2 0 002 2V6h10a2 2 0 00-2-2H4zm2 6a2 2 0 012-2h8a2 2 0 012 2v4a2 2 0 01-2 2H8a2 2 0 01-2-2v-4zm6 4a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"/>
                                  </svg>
                                  {formatBalance(balances[derivedWallet.address].usdt)}
                                </span>
                              ) : (
                                <span className="text-gray-400 text-sm">Yükleniyor...</span>
                              )}
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => {
                                    setSelectedWallet(derivedWallet);
                                    setShowTransferModal(true);
                                    setTransferMode('single');
                                    setTransferResults([]);
                                  }}
                                  className="bg-tron-red hover:bg-red-700 text-white p-2 rounded shadow transition-colors"
                                  title="Transfer"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => setShowQR(showQR === derivedWallet.address ? null : derivedWallet.address)}
                                  className="bg-white dark:bg-gray-700 p-2 rounded shadow hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                                  title="QR Kodu Göster"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => copyToClipboard(derivedWallet.address, idx)}
                                  className="bg-white dark:bg-gray-700 p-2 rounded shadow hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                                  title="Adresi Kopyala"
                                >
                                  {copiedIndex === idx ? (
                                    <svg className="w-4 h-4 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                    </svg>
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    
                    {/* QR Code Modal */}
                    {showQR && qrCodes[showQR] && (
                      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setShowQR(null)}>
                        <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-2xl" onClick={(e) => e.stopPropagation()}>
                          <div className="flex justify-between items-center mb-4">
                            <h3 className="font-semibold text-lg">QR Kod</h3>
                            <button
                              onClick={() => setShowQR(null)}
                              className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                            >
                              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                          <img src={qrCodes[showQR]} alt="QR Code" className="w-64 h-64" />
                          <p className="text-xs text-center mt-3 font-mono text-gray-600 dark:text-gray-400 break-all">{showQR}</p>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {loadingBalances && (
                    <div className="text-center py-4 text-sm text-gray-600 dark:text-gray-400">
                      <div className="inline-flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Bakiyeler yükleniyor...
                      </div>
                    </div>
                  )}

                  {/* Pagination */}
                  <div className="flex items-center justify-between border-t dark:border-gray-700 pt-6">
                    <button
                      onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                      disabled={currentPage === 0 || loading}
                      className="btn-secondary disabled:opacity-30 flex items-center gap-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                      Önceki
                    </button>
                    <span className="text-gray-600 dark:text-gray-400 font-semibold flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                      Sayfa {currentPage + 1} • Cüzdan {currentPage * walletsPerPage} - {(currentPage + 1) * walletsPerPage}
                    </span>
                    <button
                      onClick={() => setCurrentPage(currentPage + 1)}
                      disabled={loading}
                      className="btn-secondary flex items-center gap-2"
                    >
                      Sonraki
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                </>
              )}
            </div>
            )}
            
            {/* Message if imported from private key */}
            {!wallet.mnemonic && (
              <div className="card">
                <div className="text-center py-8">
                  <svg className="w-16 h-16 mx-auto text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h3 className="text-xl font-semibold mb-2">Alt Cüzdanlar Kullanılamıyor</h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    Private key ile import edilmiş cüzdanlar için alt cüzdan türetme özelliği kullanılamaz.
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-500 mt-2">
                    Alt cüzdan özelliğini kullanmak için mnemonic (12 kelime) ile cüzdan oluşturun veya import edin.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowTransferModal(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold flex items-center gap-2">
                  <svg className="w-6 h-6 text-tron-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  {transferMode === 'single' ? 'Tekli Transfer' : transferMode === 'bulk' ? 'Toplu Transfer' : 'Toplu Bölme'}
                </h3>
                <button
                  onClick={() => setShowTransferModal(false)}
                  className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Transfer Type Selection */}
              <div className="mb-6">
                <label className="block text-sm font-semibold mb-2">Transfer Tipi:</label>
                <div className="flex gap-3">
                  <button
                    onClick={() => setTransferType('TRX')}
                    className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors ${
                      transferType === 'TRX'
                        ? 'bg-tron-red text-white'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    TRX
                  </button>
                  <button
                    onClick={() => setTransferType('USDT')}
                    className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors ${
                      transferType === 'USDT'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    USDT
                  </button>
                </div>
              </div>

              {transferMode === 'single' && selectedWallet && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold mb-2">Kaynak Cüzdan:</label>
                    <div className="bg-gray-100 dark:bg-gray-700 p-3 rounded-lg">
                      <p className="font-mono text-sm break-all">{selectedWallet.address}</p>
                      {balances[selectedWallet.address] && (
                        <p className="text-sm mt-2 text-gray-600 dark:text-gray-400">
                          Bakiye: {formatBalance(transferType === 'TRX' ? balances[selectedWallet.address].trx : balances[selectedWallet.address].usdt)} {transferType}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">Alıcı Adresi:</label>
                    <input
                      type="text"
                      value={recipientAddress}
                      onChange={(e) => setRecipientAddress(e.target.value)}
                      placeholder="T..."
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">Miktar ({transferType}):</label>
                    <input
                      type="number"
                      value={transferAmount}
                      onChange={(e) => setTransferAmount(e.target.value)}
                      placeholder="0.00"
                      step="0.000001"
                      className="input-field"
                    />
                  </div>

                  <button
                    onClick={handleSingleTransfer}
                    disabled={transferring}
                    className="btn-primary w-full"
                  >
                    {transferring ? 'Transfer Ediliyor...' : 'Transfer Et'}
                  </button>
                </div>
              )}

              {transferMode === 'bulk' && (
                <div className="space-y-4">
                  <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                    <p className="text-sm text-blue-800 dark:text-blue-300">
                      <strong>{selectedWallets.size}</strong> cüzdan seçili
                    </p>
                    <button
                      onClick={selectAllWithBalance}
                      className="text-sm text-blue-600 dark:text-blue-400 underline mt-2"
                    >
                      Bakiyesi olan tüm cüzdanları seç
                    </button>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">Alıcı Adresi (Toplama Adresi):</label>
                    <input
                      type="text"
                      value={recipientAddress}
                      onChange={(e) => setRecipientAddress(e.target.value)}
                      placeholder="T..."
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold mb-2">Minimum Bakiye ({transferType}):</label>
                    <input
                      type="number"
                      value={minBulkAmount}
                      onChange={(e) => setMinBulkAmount(e.target.value)}
                      placeholder="1"
                      step="0.000001"
                      className="input-field"
                    />
                    <p className="text-xs text-gray-500 mt-1">Bu miktardan az bakiyesi olan cüzdanlar atlanacak</p>
                  </div>

                  <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg">
                    <p className="text-sm text-yellow-800 dark:text-yellow-300">
                      ⚠️ {transferType === 'TRX' ? 'Her cüzdanda 1 TRX' : 'TRC20 için her cüzdanda en az 5 TRX'} işlem ücreti için kalacak
                    </p>
                  </div>

                  <button
                    onClick={handleBulkTransfer}
                    disabled={transferring || selectedWallets.size === 0}
                    className="btn-primary w-full"
                  >
                    {transferring ? 'Transfer Ediliyor...' : `${selectedWallets.size} Cüzdandan Toplu Transfer`}
                  </button>
                </div>
              )}

              {transferMode === 'distribute' && (
                <div className="space-y-4">
                  {/* Source Wallet Selection */}
                  <div>
                    <label className="block text-sm font-semibold mb-2">Kaynak Cüzdan (Bölünecek):</label>
                    <select
                      value={sourceWallet?.index ?? ''}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === '-1' && wallet) {
                          // Ana cüzdan seçildi
                          setSourceWallet({
                            index: -1,
                            address: wallet.address,
                            privateKey: wallet.privateKey,
                            path: "m/44'/195'/0'/0/0",
                          });
                        } else {
                          const w = derivedWallets.find(w => w.index === parseInt(value));
                          setSourceWallet(w || null);
                        }
                      }}
                      className="input-field"
                    >
                      <option value="">Seçiniz...</option>
                      {wallet && (
                        <option value="-1">
                          Ana Cüzdan - {wallet.address.slice(0, 8)}...{wallet.address.slice(-6)} 
                          {balances[wallet.address] && ` (${formatBalance(transferType === 'TRX' ? balances[wallet.address].trx : balances[wallet.address].usdt)} ${transferType})`}
                        </option>
                      )}
                      {derivedWallets.map(w => (
                        <option key={w.index} value={w.index}>
                          #{w.index} - {w.address.slice(0, 8)}...{w.address.slice(-6)} 
                          {balances[w.address] && ` (${formatBalance(transferType === 'TRX' ? balances[w.address].trx : balances[w.address].usdt)} ${transferType})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                    <p className="text-sm text-blue-800 dark:text-blue-300">
                      <strong>{selectedWallets.size}</strong> hedef cüzdan seçili
                    </p>
                    <button
                      onClick={() => {
                        // Select all except source wallet
                        const allExceptSource = derivedWallets
                          .filter(w => w.index !== sourceWallet?.index)
                          .map(w => w.index);
                        setSelectedWallets(new Set(allExceptSource));
                      }}
                      className="text-sm text-blue-600 dark:text-blue-400 underline mt-2"
                    >
                      Tüm hedef cüzdanları seç
                    </button>
                  </div>

                  {/* Distribution Mode */}
                  <div>
                    <label className="block text-sm font-semibold mb-2">Dağıtım Modu:</label>
                    <div className="flex gap-3">
                      <button
                        onClick={() => setDistributionMode('equal')}
                        className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-colors text-sm ${
                          distributionMode === 'equal'
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        Eşit Bölme
                      </button>
                      <button
                        onClick={() => setDistributionMode('custom')}
                        className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-colors text-sm ${
                          distributionMode === 'custom'
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        Özel Miktar
                      </button>
                    </div>
                  </div>

                  {distributionMode === 'custom' && (
                    <div>
                      <label className="block text-sm font-semibold mb-2">Her Cüzdana Gönderilecek Miktar ({transferType}):</label>
                      <input
                        type="number"
                        value={customAmountPerWallet}
                        onChange={(e) => setCustomAmountPerWallet(e.target.value)}
                        placeholder="0.00"
                        step="0.000001"
                        className="input-field"
                      />
                    </div>
                  )}

                  {/* Distribution Preview */}
                  {sourceWallet && selectedWallets.size > 0 && (() => {
                    const preview = getDistributionPreview();
                    return preview ? (
                      <div className="bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
                        <h4 className="font-semibold mb-3 text-purple-900 dark:text-purple-300">📊 Dağıtım Önizleme:</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-700 dark:text-gray-300">Her cüzdana:</span>
                            <span className="font-bold text-purple-900 dark:text-purple-300">
                              {formatBalance(preview.perWallet)} {transferType}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-700 dark:text-gray-300">Toplam gönderilecek:</span>
                            <span className="font-bold text-purple-900 dark:text-purple-300">
                              {formatBalance(preview.total)} {transferType}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-700 dark:text-gray-300">Kaynak cüzdanda kalacak:</span>
                            <span className="font-bold text-purple-900 dark:text-purple-300">
                              {formatBalance(preview.remaining)} {transferType}
                              {transferType === 'TRX' && ' (işlem ücretleri için)'}
                            </span>
                          </div>
                          <div className="flex justify-between pt-2 border-t border-purple-200 dark:border-purple-700">
                            <span className="text-gray-700 dark:text-gray-300">Hedef cüzdan sayısı:</span>
                            <span className="font-bold text-purple-900 dark:text-purple-300">
                              {selectedWallets.size}
                            </span>
                          </div>
                        </div>
                      </div>
                    ) : null;
                  })()}

                  <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg">
                    <p className="text-sm text-yellow-800 dark:text-yellow-300">
                      ⚠️ {transferType === 'TRX' 
                        ? 'Her transfer için ~1 TRX işlem ücreti kaynak cüzdanda kalacak' 
                        : 'TRC20 transferleri için kaynak cüzdanda yeterli TRX olmalı (~15 TRX/transfer)'}
                    </p>
                  </div>

                  <button
                    onClick={handleDistribute}
                    disabled={transferring || !sourceWallet || selectedWallets.size === 0}
                    className="btn-primary w-full"
                  >
                    {transferring ? 'Dağıtılıyor...' : `${selectedWallets.size} Cüzdana Dağıt`}
                  </button>
                </div>
              )}

              {/* Transfer Results */}
              {transferResults.length > 0 && (
                <div className="mt-6 space-y-2 max-h-96 overflow-y-auto">
                  <h4 className="font-semibold mb-3">Transfer Sonuçları:</h4>
                  {transferResults.map((result, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg text-sm ${
                        result.success
                          ? 'bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300'
                          : 'bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-300'
                      }`}
                    >
                      {result.success ? (
                        <>
                          <p className="font-semibold">✓ Başarılı</p>
                          <p className="font-mono text-xs mt-1">From: {result.fromAddress.slice(0, 8)}...{result.fromAddress.slice(-6)}</p>
                          <p className="font-mono text-xs">Amount: {result.amount} {result.type}</p>
                          {result.txid && (
                            <a
                              href={`${networkConfig.explorer}/#/transaction/${result.txid}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs underline mt-1 block"
                            >
                              TxID: {result.txid.slice(0, 8)}...{result.txid.slice(-6)} ({networkConfig.networkName})
                            </a>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="font-semibold">✗ Başarısız</p>
                          <p className="font-mono text-xs mt-1">From: {result.fromAddress?.slice(0, 8)}...{result.fromAddress?.slice(-6)}</p>
                          <p className="text-xs mt-1">{result.error}</p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center mt-12 text-gray-500 dark:text-gray-400 text-sm">
        <p className="flex items-center justify-center gap-2">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10 2L2 7v10c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-10-5z"/>
          </svg>
          TRON Wallet Manager • HD Wallet BIP44 Standardı
        </p>
        <p className="mt-2 flex items-center justify-center gap-2">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          Bu uygulama eğitim amaçlıdır. Üretim ortamında kullanmadan önce güvenlik önlemleri alın.
        </p>
      </footer>
    </main>
  );
}

