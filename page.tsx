'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { collection, addDoc, updateDoc, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { TrendingUp, TrendingDown, Plus, X, Calendar as CalendarIcon, ChevronDown, Trash2, Zap, BarChart3 } from 'lucide-react';
import confetti from 'canvas-confetti';

interface Bet {
  id?: string;
  date: string;
  day: number;
  month: number;
  year: number;
  market: string;
  amount: number;
  result: 'win' | 'lose';
  createdAt: number;
}

const MARKETS = ['All Markets', 'NSE', 'BSE', 'MCX', 'Forex', 'Crypto', 'Options', 'Futures'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// Bug fix: the calendar grid was hardcoded to 30 days. This respects real month
// lengths (28/29/30/31), including leap years, via the JS Date rollover trick.
function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

export default function Home() {
  const [bets, setBets] = useState<Bet[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMarket, setSelectedMarket] = useState('All Markets');

  const [amountInput, setAmountInput] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [clickedDay, setClickedDay] = useState(new Date().getDate());
  const [tradeResult, setTradeResult] = useState<'win' | 'lose'>('win');
  const [modalMarket, setModalMarket] = useState('NSE');

  useEffect(() => {
    const q = query(
      collection(db, 'bets'),
      where('month', '==', selectedMonth),
      where('year', '==', selectedYear)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const betList: Bet[] = [];
      snapshot.forEach((docSnap) => {
        betList.push({ id: docSnap.id, ...docSnap.data() } as Bet);
      });
      betList.sort((a, b) => a.day - b.day);
      setBets(betList);
    }, (error) => {
      console.error('Firestore Error:', error);
    });

    return () => unsubscribe();
  }, [selectedMonth, selectedYear]);

  const filteredBets = selectedMarket === 'All Markets' ? bets : bets.filter(b => b.market === selectedMarket);
  const totalBets = filteredBets.length;
  const winningBets = filteredBets.filter(b => b.result === 'win').length;
  const losingBets = filteredBets.filter(b => b.result === 'lose').length;
  const winPercent = totalBets > 0 ? Math.round((winningBets / totalBets) * 100) : 0;
  const losePercent = totalBets > 0 ? Math.round((losingBets / totalBets) * 100) : 0;
  const totalAmount = filteredBets.reduce((sum, b) => sum + b.amount, 0);

  // Bug fix: opening the modal now pre-fills the existing entry for that day
  // (if any) so editing a day updates it instead of creating a duplicate.
  const openDayModal = (dayNum: number) => {
    setClickedDay(dayNum);
    const existing = bets.find(b => b.day === dayNum);
    if (existing) {
      setAmountInput(String(existing.amount));
      setTradeResult(existing.result);
      setModalMarket(existing.market);
    } else {
      setAmountInput('');
      setTradeResult('win');
      setModalMarket(selectedMarket === 'All Markets' ? 'NSE' : selectedMarket);
    }
    setIsModalOpen(true);
  };

  const handleAddTrade = async () => {
    if (!amountInput || Number(amountInput) <= 0) return;
    try {
      // Bug fix: previously this always called addDoc, so re-logging a day
      // that already had a trade created a second, overlapping record instead
      // of replacing it. Now it updates the existing doc for that day if present.
      const existing = bets.find(b => b.day === clickedDay);
      const payload = {
        date: `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-${String(clickedDay).padStart(2, '0')}`,
        day: clickedDay,
        month: selectedMonth,
        year: selectedYear,
        market: modalMarket,
        amount: Number(amountInput),
        result: tradeResult,
        createdAt: existing?.createdAt ?? Date.now(),
      };

      if (existing?.id) {
        await updateDoc(doc(db, 'bets', existing.id), payload);
      } else {
        await addDoc(collection(db, 'bets'), payload);
      }

      if (tradeResult === 'win') {
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      }

      setAmountInput('');
      setIsModalOpen(false);
    } catch (err) {
      console.error('Error saving trade: ', err);
    }
  };

  const handleDeleteBet = async (id?: string) => {
    if (!id) return;
    try { await deleteDoc(doc(db, 'bets', id)); } catch (err) { console.error(err); }
  };

  return (
    <div className="min-h-screen pb-12">
      <div className="mesh-bg" />
      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">

        {/* HEADER */}
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-3xl p-6 flex flex-col md:flex-row items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center glow-purple">
              <Zap className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold bg-gradient-to-r from-white via-gray-200 to-purple-300 bg-clip-text text-transparent">
                Goutam portfolio
              </h1>
              <p className="text-xs text-purple-300/70 font-medium tracking-wider uppercase">Live Firestore Trading Tracker</p>
            </div>
          </div>
          <span className="px-4 py-2 rounded-full glass-pill text-xs font-semibold text-emerald-400 border border-emerald-500/20 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Live Database Sync
          </span>
        </motion.header>

        {/* TOP ROW */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="md:col-span-7 glass-panel rounded-3xl p-6 flex items-center justify-around flex-wrap gap-6">
            <div className="flex flex-col items-center gap-2">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path className="text-white/10" strokeWidth="3.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <motion.path className="text-emerald-500" strokeWidth="3.5" strokeDasharray={`${winPercent}, 100`} strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" initial={{ strokeDasharray: "0, 100" }} animate={{ strokeDasharray: `${winPercent}, 100` }} transition={{ duration: 1.2 }} />
                </svg>
                <div className="absolute text-center">
                  <span className="text-2xl font-black text-emerald-400">{winPercent}%</span>
                  <span className="block text-[10px] uppercase text-gray-400 font-bold">Win Rate</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="relative w-32 h-32 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path className="text-white/10" strokeWidth="3.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <motion.path className="text-rose-500" strokeWidth="3.5" strokeDasharray={`${losePercent}, 100`} strokeLinecap="round" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" initial={{ strokeDasharray: "0, 100" }} animate={{ strokeDasharray: `${losePercent}, 100` }} transition={{ duration: 1.2 }} />
                </svg>
                <div className="absolute text-center">
                  <span className="text-2xl font-black text-rose-400">{losePercent}%</span>
                  <span className="block text-[10px] uppercase text-gray-400 font-bold">Loss Rate</span>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="md:col-span-5 glass-panel rounded-3xl p-6 flex flex-col justify-between gap-4">
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1">Amount (₹)</label>
              <div className="text-4xl font-black text-white">₹{totalAmount.toLocaleString('en-IN')}</div>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Market (Drop Down)</label>
              <div className="relative">
                <select value={selectedMarket} onChange={(e) => setSelectedMarket(e.target.value)} className="w-full glass-input text-white text-sm font-semibold rounded-2xl px-4 py-3 appearance-none focus:outline-none cursor-pointer">
                  {MARKETS.map((m) => (<option key={m} value={m} className="bg-slate-900 text-white">{m}</option>))}
                </select>
                <ChevronDown className="w-5 h-5 text-gray-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </motion.div>
        </div>

        {/* MIDDLE SECTION */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-panel rounded-3xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <CalendarIcon className="w-5 h-5 text-purple-400" />
              <h2 className="text-lg font-bold text-white">Date (today): <span className="text-purple-300">{new Date().toDateString()}</span></h2>
            </div>
            <div className="flex items-center gap-2">
              <select value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))} className="glass-pill text-white text-sm font-bold rounded-xl px-4 py-2 appearance-none cursor-pointer focus:outline-none">
                {MONTHS.map((m, idx) => (<option key={m} value={idx} className="bg-slate-900 text-white">{m}</option>))}
              </select>
              <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} className="glass-pill text-white text-sm font-bold rounded-xl px-4 py-2 appearance-none cursor-pointer focus:outline-none">
                {[2024, 2025, 2026].map((y) => (<option key={y} value={y} className="bg-slate-900 text-white">{y}</option>))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-xs text-gray-400 font-medium mb-4">Click any day circle to log trade (Green for Win, Red for Loss):</p>
            <div className="grid grid-cols-5 sm:grid-cols-7 md:grid-cols-10 gap-3">
              {Array.from({ length: daysInMonth(selectedYear, selectedMonth) }).map((_, index) => {
                const dayNum = index + 1;
                const betForDay = filteredBets.find(b => b.day === dayNum);
                const isWin = betForDay?.result === 'win';
                const isLose = betForDay?.result === 'lose';
                return (
                  <button key={dayNum} onClick={() => openDayModal(dayNum)} className={`day-circle relative aspect-square rounded-full flex flex-col items-center justify-center font-black text-sm border cursor-pointer ${isWin ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 glow-win' : ''} ${isLose ? 'bg-rose-500/20 border-rose-500 text-rose-300 glow-lose' : ''} ${!betForDay ? 'bg-white/5 border-white/10 text-gray-300 hover:border-purple-400/50' : ''}`}>
                    <span>{dayNum}</span>
                    {betForDay && <span className={`text-[9px] font-bold ${isWin ? 'text-emerald-400' : 'text-rose-400'}`}>{isWin ? 'WIN' : 'LOSS'}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>

        {/* BOTTOM SECTION */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-panel rounded-3xl p-6 space-y-6">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 className="w-5 h-5 text-purple-400" />
            <h3 className="text-lg font-bold text-white">Number of bet & Statistics</h3>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm font-bold">
              <span className="text-gray-300">Number of bet</span>
              <span className="text-purple-300 text-lg">{totalBets}</span>
            </div>
            <div className="h-4 w-full bg-white/5 rounded-full overflow-hidden p-0.5 border border-white/10">
              <div className="h-full bg-gradient-to-r from-purple-600 to-indigo-500 rounded-full transition-all duration-1000" style={{ width: `${Math.min(totalBets * 10, 100)}%` }} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm font-bold">
              <span className="text-emerald-400">Winning bet (Green)</span>
              <span className="text-emerald-400 text-lg">{winningBets}</span>
            </div>
            <div className="h-4 w-full bg-white/5 rounded-full overflow-hidden p-0.5 border border-white/10">
              <div className="h-full bg-gradient-to-r from-emerald-500 to-green-400 rounded-full transition-all duration-1000" style={{ width: `${totalBets > 0 ? (winningBets / totalBets) * 100 : 0}%` }} />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center text-sm font-bold">
              <span className="text-rose-400">Lose bet (Red)</span>
              <span className="text-rose-400 text-lg">{losingBets}</span>
            </div>
            <div className="h-4 w-full bg-white/5 rounded-full overflow-hidden p-0.5 border border-white/10">
              <div className="h-full bg-gradient-to-r from-rose-600 to-red-400 rounded-full transition-all duration-1000" style={{ width: `${totalBets > 0 ? (losingBets / totalBets) * 100 : 0}%` }} />
            </div>
          </div>
        </motion.div>

        {/* LOGGED TRADES — this section was cut off in the source; added below */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">Logged Trades</h3>
            <span className="text-xs text-gray-400 font-medium">{MONTHS[selectedMonth]} {selectedYear}</span>
          </div>

          {filteredBets.length === 0 ? (
            <p className="text-sm text-gray-400 py-6 text-center">No trades logged yet for this view. Click a day above to add one.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              <AnimatePresence>
                {filteredBets.map((bet) => (
                  <motion.div
                    key={bet.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className="flex items-center justify-between glass-pill rounded-2xl px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${bet.result === 'win' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                        {bet.result === 'win' ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Day {bet.day} · {bet.market}</p>
                        <p className="text-xs text-gray-400">{bet.date}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-sm font-black ${bet.result === 'win' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {bet.result === 'win' ? '+' : '-'}₹{bet.amount.toLocaleString('en-IN')}
                      </span>
                      <button onClick={() => handleDeleteBet(bet.id)} className="text-gray-500 hover:text-rose-400 transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      </main>

      {/* ADD / EDIT TRADE MODAL — this was referenced by isModalOpen but missing from the source */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
            onClick={() => setIsModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel rounded-3xl p-6 w-full max-w-sm space-y-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">
                  Log Trade · {MONTHS[selectedMonth]} {clickedDay}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Market</label>
                <div className="relative">
                  <select value={modalMarket} onChange={(e) => setModalMarket(e.target.value)} className="w-full glass-input text-white text-sm font-semibold rounded-2xl px-4 py-3 appearance-none focus:outline-none cursor-pointer">
                    {MARKETS.filter(m => m !== 'All Markets').map((m) => (<option key={m} value={m} className="bg-slate-900 text-white">{m}</option>))}
                  </select>
                  <ChevronDown className="w-5 h-5 text-gray-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Amount (₹)</label>
                <input
                  type="number"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0"
                  className="w-full glass-input text-white text-lg font-bold rounded-2xl px-4 py-3 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Result</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setTradeResult('win')}
                    className={`flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-sm border transition-all ${tradeResult === 'win' ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 glow-win' : 'bg-white/5 border-white/10 text-gray-400'}`}
                  >
                    <TrendingUp className="w-4 h-4" /> Win
                  </button>
                  <button
                    onClick={() => setTradeResult('lose')}
                    className={`flex items-center justify-center gap-2 py-3 rounded-2xl font-bold text-sm border transition-all ${tradeResult === 'lose' ? 'bg-rose-500/20 border-rose-500 text-rose-300 glow-lose' : 'bg-white/5 border-white/10 text-gray-400'}`}
                  >
                    <TrendingDown className="w-4 h-4" /> Loss
                  </button>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                {bets.find(b => b.day === clickedDay)?.id && (
                  <button
                    onClick={() => { handleDeleteBet(bets.find(b => b.day === clickedDay)?.id); setIsModalOpen(false); }}
                    className="flex-shrink-0 px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={handleAddTrade}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-500 text-white font-bold text-sm glow-purple"
                >
                  <Plus className="w-4 h-4" /> Save Trade
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
