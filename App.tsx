
import React, { useState, useEffect, useCallback } from 'react';
import { User, GameHistoryEntry, ColorType, Bet, Transaction, GameMode, PaymentMethod } from './types';
import Login from './components/Login';
import Register from './components/Register';
import Dashboard from './components/Dashboard';
import Wallet from './components/Wallet';
import Profile from './components/Profile';
import Navigation from './components/Navigation';
import Report from './components/Report';
import ResultModal from './components/ResultModal';

const MODE_DURATIONS: Record<GameMode, number> = {
  '30s': 30, '1m': 60, '2m': 120, '3m': 180, '5m': 300, '10m': 600
};

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<'HOME' | 'WALLET' | 'REPORT' | 'PROFILE' | 'LOGIN' | 'REGISTER'>('LOGIN');
  const [selectedMode, setSelectedMode] = useState<GameMode>('30s');
  const [showResultModal, setShowResultModal] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<{
    isWin: boolean;
    amount: number;
    color: ColorType;
    number: number;
    hasBet: boolean;
  } | null>(null);
  
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('sd_user');
    return saved ? JSON.parse(saved) : null;
  });

  const [gameHistory, setGameHistory] = useState<Record<GameMode, GameHistoryEntry[]>>(() => {
    const saved = localStorage.getItem('sd_history_multi');
    if (saved) return JSON.parse(saved);
    const initial: any = {};
    (['30s', '1m', '2m', '3m', '5m', '10m'] as GameMode[]).forEach(mode => {
      initial[mode] = Array.from({ length: 10 }, (_, i) => ({
        period: `2024${mode.replace('s','').replace('m','')}${1000 - i}`,
        result: [ColorType.RED, ColorType.GREEN, ColorType.VIOLET][Math.floor(Math.random() * 3)],
        number: Math.floor(Math.random() * 10),
        timestamp: Date.now() - (i + 1) * 30000,
        mode
      }));
    });
    return initial;
  });

  const [bets, setBets] = useState<Bet[]>(() => {
    const saved = localStorage.getItem('sd_bets');
    return saved ? JSON.parse(saved) : [];
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('sd_tx');
    return saved ? JSON.parse(saved) : [];
  });

  const [currentPeriods, setCurrentPeriods] = useState<Record<GameMode, string>>(() => {
    const initial: any = {};
    (['30s', '1m', '2m', '3m', '5m', '10m'] as GameMode[]).forEach(mode => {
      const last = gameHistory[mode]?.[0]?.period;
      initial[mode] = last ? (parseInt(last) + 1).toString() : `2024${mode.replace('s','').replace('m','')}1001`;
    });
    return initial;
  });

  const [timers, setTimers] = useState<Record<GameMode, number>>({
    '30s': 30, '1m': 60, '2m': 120, '3m': 180, '5m': 300, '10m': 600
  });

  useEffect(() => {
    if (user) localStorage.setItem('sd_user', JSON.stringify(user));
    else localStorage.removeItem('sd_user');
  }, [user]);

  useEffect(() => localStorage.setItem('sd_history_multi', JSON.stringify(gameHistory)), [gameHistory]);
  useEffect(() => localStorage.setItem('sd_bets', JSON.stringify(bets)), [bets]);
  useEffect(() => localStorage.setItem('sd_tx', JSON.stringify(transactions)), [transactions]);

  const handleRoundEnd = useCallback((mode: GameMode) => {
    const resultColor = [ColorType.RED, ColorType.GREEN, ColorType.VIOLET][Math.floor(Math.random() * 3)];
    const resultNumber = Math.floor(Math.random() * 10);
    const period = currentPeriods[mode];

    const newEntry: GameHistoryEntry = {
      period, result: resultColor, number: resultNumber, timestamp: Date.now(), mode
    };

    setGameHistory(prev => ({ ...prev, [mode]: [newEntry, ...prev[mode]].slice(0, 100) }));
    
    let roundWinAmount = 0;
    let userHasBetInRound = false;

    setBets(prevBets => {
      const updatedBets: Bet[] = prevBets.map(bet => {
        if (bet.period === period && bet.mode === mode && bet.status === 'PENDING') {
          userHasBetInRound = true;
          const isWin = bet.selection === resultColor;
          let multiplier = 2;
          if (bet.selection === ColorType.VIOLET) multiplier = 4.5;
          const payout = isWin ? bet.amount * multiplier : 0;
          if (isWin) {
            roundWinAmount += payout;
            setUser(u => u ? { ...u, balance: u.balance + payout } : null);
          }
          return { ...bet, status: isWin ? 'WIN' : 'LOSS', payout };
        }
        return bet;
      });
      return updatedBets;
    });

    // Trigger Result Modal if user is on Home and it's the selected mode
    if (mode === selectedMode && currentPage === 'HOME') {
      setLastOutcome({
        isWin: roundWinAmount > 0,
        amount: roundWinAmount,
        color: resultColor,
        number: resultNumber,
        hasBet: userHasBetInRound
      });
      setShowResultModal(true);
      setTimeout(() => setShowResultModal(false), 6000);
    }

    setCurrentPeriods(prev => ({ ...prev, [mode]: (parseInt(prev[mode]) + 1).toString() }));
  }, [currentPeriods, selectedMode, currentPage]);

  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      setTimers(prev => {
        const next = { ...prev };
        (Object.keys(next) as GameMode[]).forEach(mode => {
          if (next[mode] <= 1) {
            handleRoundEnd(mode);
            next[mode] = MODE_DURATIONS[mode];
          } else {
            next[mode] -= 1;
          }
        });
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [user, handleRoundEnd]);

  const placeBet = (color: ColorType, amount: number) => {
    if (!user) return;
    if (user.balance < amount) return alert("Insufficient balance");
    if (timers[selectedMode] <= 5) return alert("Betting closed for this round");
    const newBet: Bet = {
      period: currentPeriods[selectedMode],
      selection: color, amount, status: 'PENDING', mode: selectedMode
    };
    setUser({ ...user, balance: user.balance - amount });
    setBets(prev => [newBet, ...prev]);
  };

  const handleDeposit = (amount: number, method: PaymentMethod) => {
    if (!user) return;
    if (amount < 100) return alert("Minimum deposit is ₹100");
    const depositBonus = 100;
    const totalToAdd = amount + depositBonus;
    const newTx: Transaction = { id: `DEP${Date.now()}`, type: 'DEPOSIT', amount, status: 'SUCCESS', timestamp: Date.now(), method };
    const bonusTx: Transaction = { id: `BON${Date.now()}`, type: 'BONUS', amount: depositBonus, status: 'SUCCESS', timestamp: Date.now() };
    setTransactions(prev => [newTx, bonusTx, ...prev]);
    setUser({ ...user, balance: user.balance + totalToAdd });
  };

  const handleWithdraw = (amount: number, method: PaymentMethod) => {
    if (!user) return;
    if (amount < 100) return alert("Minimum withdrawal is ₹100");
    if (user.balance < amount) return alert("Insufficient balance");
    const fee = amount * 0.05;
    const netAmount = amount - fee;
    const newTx: Transaction = { id: `WTH${Date.now()}`, type: 'WITHDRAWAL', amount: netAmount, fee: fee, status: 'PENDING', timestamp: Date.now(), method };
    setTransactions(prev => [newTx, ...prev]);
    setUser({ ...user, balance: user.balance - amount });
    setTimeout(() => {
      setTransactions(prev => prev.map(tx => tx.id === newTx.id ? { ...tx, status: 'SUCCESS' } : tx));
    }, 5000);
  };

  const clearBets = () => {
    setBets([]);
  };

  const logout = () => {
    setUser(null);
    setCurrentPage('LOGIN');
    localStorage.clear();
  };

  if (!user && currentPage === 'LOGIN') return <Login onLogin={u => { setUser(u); setCurrentPage('HOME'); }} onSwitch={() => setCurrentPage('REGISTER')} />;
  if (!user && currentPage === 'REGISTER') return <Register onRegister={u => { setUser(u); setCurrentPage('HOME'); }} onSwitch={() => setCurrentPage('LOGIN')} />;

  return (
    <div className="min-h-screen pb-24 max-w-md mx-auto bg-neutral-950 shadow-2xl relative border-x border-neutral-900">
      {showResultModal && lastOutcome && (
        <ResultModal 
          outcome={lastOutcome} 
          onClose={() => setShowResultModal(false)} 
        />
      )}

      <header className="p-4 bg-neutral-900/50 backdrop-blur-md border-b border-neutral-800 flex justify-between items-center sticky top-0 z-40">
        <div className="flex items-center gap-2">
           <div className="w-8 h-8 bg-yellow-500 rounded-lg flex items-center justify-center font-black text-black text-sm">SD</div>
           <h1 className="text-lg font-black text-white tracking-tighter">SD COLOR</h1>
        </div>
        <div className="flex flex-col items-end">
          <p className="text-[10px] uppercase font-bold text-neutral-500 tracking-widest">Balance</p>
          <p className="text-sm font-black text-green-400">₹{user?.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
        </div>
      </header>

      <main className="p-4 space-y-6">
        {currentPage === 'HOME' && (
          <Dashboard 
            history={gameHistory[selectedMode]} 
            bets={bets.filter(b => b.mode === selectedMode)} 
            currentPeriod={currentPeriods[selectedMode]} 
            timeLeft={timers[selectedMode]} 
            onBet={placeBet} 
            selectedMode={selectedMode}
            onModeChange={setSelectedMode}
          />
        )}
        {currentPage === 'WALLET' && (
          <Wallet transactions={transactions} onDeposit={handleDeposit} onWithdraw={handleWithdraw} balance={user?.balance || 0} />
        )}
        {currentPage === 'REPORT' && <Report bets={bets} onClearBets={clearBets} />}
        {currentPage === 'PROFILE' && <Profile user={user} onLogout={logout} bets={bets} onReferralSuccess={() => setUser(u => u ? {...u, referrals: u.referrals + 1, balance: u.balance + 100} : null)}/>}
      </main>

      <Navigation current={currentPage} setPage={setCurrentPage} />
    </div>
  );
};

export default App;
