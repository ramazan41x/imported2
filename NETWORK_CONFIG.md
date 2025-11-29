# Network Configuration

## Current Network: NILE TESTNET ⚠️

### Network Details:
- **Network:** Nile Testnet
- **API:** https://nile.trongrid.io
- **USDT Contract:** TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf
- **Explorer:** https://nile.tronscan.org

### Test Token Faucet:
- **TRX Faucet:** https://nileex.io/join/getJoinPage
- **Get Test TRX:** 10,000 TRX per day for testing

---

## Mainnet'e Dönmek İçin:

`utils/tronWallet.ts` dosyasında:

```typescript
const USE_TESTNET = false; // false yapın
```

### Mainnet Details:
- **Network:** Mainnet
- **API:** https://api.trongrid.io
- **USDT Contract:** TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t
- **Explorer:** https://tronscan.org

---

## ⚠️ UYARI

**Testnet'teyken:**
- Gerçek para kullanılmaz
- Test TRX ve USDT kullanılır
- Mainnet cüzdanları çalışmaz
- Transferler gerçek değildir

**Mainnet'e geçmeden önce:**
1. `USE_TESTNET = false` yapın
2. Kodu yeniden deploy edin
3. Test edin

