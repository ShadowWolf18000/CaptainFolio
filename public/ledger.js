function balances(accounts, entries) {
  const values = accounts.map(account => account.opening)
  for (const {kind, amount, account, target} of entries) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !accounts[account] ||
        !['income','expense','transfer'].includes(kind)) throw Error('Invalid entry')
    if (kind === 'transfer') {
      if (!accounts[target] || target === account) throw Error('Invalid transfer')
      values[target] += amount
    }
    values[account] += kind === 'income' ? amount : -amount
  }
  return values
}
if (typeof module !== 'undefined') module.exports = balances
;(globalThis.loadedParts??=[]).push('0.18.0')
