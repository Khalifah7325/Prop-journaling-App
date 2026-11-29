import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  TrendingUp,
  Plus,
  Download,
  Upload,
  FileSpreadsheet,
  FileText,
  Camera,
  X,
  Trash2,
  Edit3,
  Check,
  ChevronDown,
  Search,
  Calendar,
  ShieldAlert,
  AlertTriangle,
  Database,
  Printer,
  Eye,
  BarChart3,
  ListOrdered,
  PlusCircle,
  Image as ImageIcon,
  Building2,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

type AccountPhase = 'Evaluation' | 'Funded';
type TradingSession = 'London' | 'New York' | 'Asian' | 'Overlap';
type TradeDirection = 'BUY' | 'SELL';
type TradeOutcome = 'Win' | 'Loss' | 'Break-Even' | 'Open';
type AppTab = 'log' | 'history' | 'analytics';
type AnalyticsInterval = 'this_week' | 'this_month' | 'last_30' | 'all_time' | 'custom';

interface PropAccount {
  id: string;
  name: string;
  firm: string;
  phase: AccountPhase;
  startingBalance: number;
  maxDailyLossPct: number;
  maxOverallDrawdownPct: number;
  createdAt: string;
  isSample?: boolean;
}

interface TradeScreenshot {
  id: string;
  label: 'Entry' | 'Exit';
  dataUrl: string;
  sizeBytes: number;
}

interface TradeEntry {
  id: string;
  accountId: string;
  dateTime: string; // YYYY-MM-DDTHH:mm
  session: TradingSession;
  symbol: string;
  direction: TradeDirection;
  lotSize: number;
  riskAmount: number;
  riskPct: number;
  entryPrice: string;
  stopLoss: string;
  takeProfit: string;
  setupTag: string;
  outcome: TradeOutcome;
  netPnl: number;
  rMultiple: number;
  mistakeTag: string;
  notes: string;
  screenshots: TradeScreenshot[];
  isSample?: boolean;
}

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

// ============================================================================
// CONSTANTS & SAMPLE DATA
// ============================================================================

const STORAGE_KEYS = {
  ACCOUNTS: 'ptj_accounts_v1',
  TRADES: 'ptj_trades_v1',
  SEEDED: 'ptj_seeded_v1',
} as const;

const QUOTA_BYTES = 5 * 1024 * 1024; // ~5MB typical browser localStorage limit

const SESSIONS: TradingSession[] = ['London', 'New York', 'Asian', 'Overlap'];

const SETUP_PRESETS = [
  'Liquidity Sweep',
  'Breakout',
  'Trend Continuation',
  'News',
  'Order Block',
  'Mean Reversion',
  'Session Open',
];

const MISTAKE_TAGS = [
  'Followed Plan',
  'FOMO',
  'Over-risked',
  'Early Exit',
  'Revenge Trade',
  'Moved Stop Loss',
];

const MT5_SYMBOL_SUGGESTIONS = [
  'XAUUSD',
  'EURUSD.pro',
  'GBPUSD.pro',
  'US30.cash',
  'NAS100.cash',
  'USDJPY',
  'GBPJPY.pro',
  'GER40.cash',
  'BTCUSD',
];

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getRelativeDateTime(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return toLocalDateTimeInput(d);
}

function createSampleData(): { accounts: PropAccount[]; trades: TradeEntry[] } {
  const nowIso = new Date().toISOString();
  const accounts: PropAccount[] = [
    {
      id: 'acc_sample_gft',
      name: 'GFT 1-Step $10k',
      firm: 'Goat Funded Trader',
      phase: 'Evaluation',
      startingBalance: 10000,
      maxDailyLossPct: 4,
      maxOverallDrawdownPct: 6,
      createdAt: nowIso,
      isSample: true,
    },
    {
      id: 'acc_sample_fp',
      name: 'FundingPips $50k',
      firm: 'FundingPips',
      phase: 'Funded',
      startingBalance: 50000,
      maxDailyLossPct: 5,
      maxOverallDrawdownPct: 10,
      createdAt: nowIso,
      isSample: true,
    },
  ];

  const trades: TradeEntry[] = [
    {
      id: 'tr_sample_1',
      accountId: 'acc_sample_gft',
      dateTime: getRelativeDateTime(11, 8, 45),
      session: 'London',
      symbol: 'EURUSD.pro',
      direction: 'BUY',
      lotSize: 1.25,
      riskAmount: 100,
      riskPct: 1.0,
      entryPrice: '1.08420',
      stopLoss: '1.08340',
      takeProfit: '1.08660',
      setupTag: 'Liquidity Sweep',
      outcome: 'Win',
      netPnl: 285,
      rMultiple: 2.85,
      mistakeTag: 'Followed Plan',
      notes: 'Clean Asian low sweep into London open displacement. Scaled out near previous day high.',
      screenshots: [],
      isSample: true,
    },
    {
      id: 'tr_sample_2',
      accountId: 'acc_sample_gft',
      dateTime: getRelativeDateTime(9, 14, 15),
      session: 'Overlap',
      symbol: 'XAUUSD',
      direction: 'SELL',
      lotSize: 0.4,
      riskAmount: 100,
      riskPct: 1.0,
      entryPrice: '2648.50',
      stopLoss: '2651.00',
      takeProfit: '2641.00',
      setupTag: 'Breakout',
      outcome: 'Loss',
      netPnl: -102,
      rMultiple: -1.02,
      mistakeTag: 'FOMO',
      notes: 'Entered before M15 candle closed below support. Wicked out on spread.',
      screenshots: [],
      isSample: true,
    },
    {
      id: 'tr_sample_3',
      accountId: 'acc_sample_fp',
      dateTime: getRelativeDateTime(7, 9, 30),
      session: 'London',
      symbol: 'GBPUSD.pro',
      direction: 'BUY',
      lotSize: 3.5,
      riskAmount: 350,
      riskPct: 0.7,
      entryPrice: '1.27150',
      stopLoss: '1.27050',
      takeProfit: '1.27400',
      setupTag: 'Trend Continuation',
      outcome: 'Win',
      netPnl: 840,
      rMultiple: 2.4,
      mistakeTag: 'Followed Plan',
      notes: 'H1 pullback to 50% fib & institutional order block. Held to full TP.',
      screenshots: [],
      isSample: true,
    },
    {
      id: 'tr_sample_4',
      accountId: 'acc_sample_fp',
      dateTime: getRelativeDateTime(5, 15, 40),
      session: 'New York',
      symbol: 'US30.cash',
      direction: 'SELL',
      lotSize: 2.0,
      riskAmount: 500,
      riskPct: 1.0,
      entryPrice: '43920',
      stopLoss: '44045',
      takeProfit: '43600',
      setupTag: 'Liquidity Sweep',
      outcome: 'Win',
      netPnl: 1260,
      rMultiple: 2.52,
      mistakeTag: 'Followed Plan',
      notes: 'NY open spike above pre-market high rejected sharply. Smooth continuation.',
      screenshots: [],
      isSample: true,
    },
    {
      id: 'tr_sample_5',
      accountId: 'acc_sample_fp',
      dateTime: getRelativeDateTime(4, 16, 10),
      session: 'New York',
      symbol: 'NAS100.cash',
      direction: 'BUY',
      lotSize: 1.5,
      riskAmount: 450,
      riskPct: 0.9,
      entryPrice: '20710',
      stopLoss: '20680',
      takeProfit: '20800',
      setupTag: 'News',
      outcome: 'Loss',
      netPnl: -465,
      rMultiple: -1.03,
      mistakeTag: 'Revenge Trade',
      notes: 'Chased secondary impulse after missing initial move. Violated session rule.',
      screenshots: [],
      isSample: true,
    },
    {
      id: 'tr_sample_6',
      accountId: 'acc_sample_gft',
      dateTime: getRelativeDateTime(2, 13, 25),
      session: 'Overlap',
      symbol: 'XAUUSD',
      direction: 'BUY',
      lotSize: 0.5,
      riskAmount: 100,
      riskPct: 1.0,
      entryPrice: '2632.00',
      stopLoss: '2630.00',
      takeProfit: '2638.00',
      setupTag: 'Order Block',
      outcome: 'Break-Even',
      netPnl: 0,
      rMultiple: 0,
      mistakeTag: 'Followed Plan',
      notes: 'Moved SL to BE at +1.2R prior to US macro release; tagged out cleanly.',
      screenshots: [],
      isSample: true,
    },
    {
      id: 'tr_sample_7',
      accountId: 'acc_sample_fp',
      dateTime: getRelativeDateTime(1, 10, 5),
      session: 'London',
      symbol: 'XAUUSD',
      direction: 'SELL',
      lotSize: 2.5,
      riskAmount: 500,
      riskPct: 1.0,
      entryPrice: '2664.20',
      stopLoss: '2666.20',
      takeProfit: '2658.00',
      setupTag: 'Liquidity Sweep',
      outcome: 'Win',
      netPnl: 1125,
      rMultiple: 2.25,
      mistakeTag: 'Early Exit',
      notes: 'Closed slightly ahead of final target before NY pre-market volatility.',
      screenshots: [],
      isSample: true,
    },
    {
      id: 'tr_sample_8',
      accountId: 'acc_sample_gft',
      dateTime: getRelativeDateTime(0, 9, 10),
      session: 'London',
      symbol: 'EURUSD.pro',
      direction: 'BUY',
      lotSize: 1.0,
      riskAmount: 100,
      riskPct: 1.0,
      entryPrice: '1.08850',
      stopLoss: '1.08750',
      takeProfit: '1.09100',
      setupTag: 'Trend Continuation',
      outcome: 'Open',
      netPnl: 0,
      rMultiple: 0,
      mistakeTag: 'Followed Plan',
      notes: 'Active runner protected near London session low.',
      screenshots: [],
      isSample: true,
    },
  ];

  return { accounts, trades };
}

// ============================================================================
// DEFENSIVE LOCALSTORAGE & IMAGE COMPRESSION UTILITIES
// ============================================================================

function safeReadStorage(): { accounts: PropAccount[]; trades: TradeEntry[] } {
  try {
    const rawSeeded = localStorage.getItem(STORAGE_KEYS.SEEDED);
    const rawAccounts = localStorage.getItem(STORAGE_KEYS.ACCOUNTS);
    const rawTrades = localStorage.getItem(STORAGE_KEYS.TRADES);

    if (!rawSeeded && !rawAccounts && !rawTrades) {
      const sample = createSampleData();
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(sample.accounts));
      localStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify(sample.trades));
      localStorage.setItem(STORAGE_KEYS.SEEDED, 'true');
      return sample;
    }

    let accounts: PropAccount[] = [];
    let trades: TradeEntry[] = [];

    if (rawAccounts) {
      const parsed = JSON.parse(rawAccounts);
      if (Array.isArray(parsed)) {
        accounts = parsed.filter(
          (a): a is PropAccount =>
            a &&
            typeof a === 'object' &&
            typeof a.id === 'string' &&
            typeof a.name === 'string' &&
            typeof a.startingBalance === 'number' &&
            Number.isFinite(a.startingBalance)
        );
      }
    }

    if (rawTrades) {
      const parsed = JSON.parse(rawTrades);
      if (Array.isArray(parsed)) {
        trades = parsed
          .filter(
            (t): t is TradeEntry =>
              t &&
              typeof t === 'object' &&
              typeof t.id === 'string' &&
              typeof t.accountId === 'string' &&
              typeof t.symbol === 'string'
          )
          .map((t) => ({
            ...t,
            lotSize: Number.isFinite(Number(t.lotSize)) ? Number(t.lotSize) : 0,
            riskAmount: Number.isFinite(Number(t.riskAmount)) ? Number(t.riskAmount) : 0,
            riskPct: Number.isFinite(Number(t.riskPct)) ? Number(t.riskPct) : 0,
            netPnl: Number.isFinite(Number(t.netPnl)) ? Number(t.netPnl) : 0,
            rMultiple: Number.isFinite(Number(t.rMultiple)) ? Number(t.rMultiple) : 0,
            screenshots: Array.isArray(t.screenshots) ? t.screenshots.slice(0, 2) : [],
            notes: typeof t.notes === 'string' ? t.notes : '',
          }));
      }
    }

    return { accounts, trades };
  } catch {
    return { accounts: [], trades: [] };
  }
}

function getLocalStorageUsageBytes(): number {
  try {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        const val = localStorage.getItem(key) || '';
        total += (key.length + val.length) * 2;
      }
    }
    return total;
  } catch {
    return 0;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

async function compressImageToJpeg(file: Blob): Promise<{ dataUrl: string; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxWidth = 1200;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }

        // White canvas backdrop in case source PNG has transparency
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        const sizeBytes = Math.round((dataUrl.length * 3) / 4);
        URL.revokeObjectURL(objectUrl);
        resolve({ dataUrl, sizeBytes });
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image'));
    };

    img.src = objectUrl;
  });
}

// ============================================================================
// FORMATTING & MATH HELPERS (ZERO-INPUT SAFE)
// ============================================================================

function formatCurrency(value: number, showSign = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const absFormatted = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (safe < 0) return `-$${absFormatted}`;
  if (showSign && safe > 0) return `+$${absFormatted}`;
  return `$${absFormatted}`;
}

function formatR(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const prefix = safe > 0 ? '+' : '';
  return `${prefix}${safe.toFixed(2)}R`;
}

function formatDateDisplay(dateTimeStr: string): { date: string; time: string } {
  const d = new Date(dateTimeStr);
  if (Number.isNaN(d.getTime())) {
    return { date: dateTimeStr, time: '' };
  }
  return {
    date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    time: d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
  };
}

function calcRMultiple(netPnl: number, riskAmount: number, outcome: TradeOutcome): number {
  if (outcome === 'Open' || outcome === 'Break-Even') return 0;
  if (!Number.isFinite(riskAmount) || riskAmount <= 0) return 0;
  if (!Number.isFinite(netPnl)) return 0;
  return Number((netPnl / riskAmount).toFixed(2));
}

function getIntervalRange(
  interval: AnalyticsInterval,
  customStart: string,
  customEnd: string
): { start: Date | null; end: Date | null; label: string } {
  const now = new Date();
  if (interval === 'this_week') {
    const start = new Date(now);
    const day = start.getDay(); // 0 Sun .. 6 Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + diffToMonday);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: 'This Week' };
  }
  if (interval === 'this_month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: 'This Month' };
  }
  if (interval === 'last_30') {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    return { start, end, label: 'Last 30 Days' };
  }
  if (interval === 'custom') {
    const start = customStart ? new Date(`${customStart}T00:00:00`) : null;
    const end = customEnd ? new Date(`${customEnd}T23:59:59.999`) : null;
    const label =
      customStart && customEnd
        ? `${customStart} to ${customEnd}`
        : customStart
          ? `From ${customStart}`
          : customEnd
            ? `Until ${customEnd}`
            : 'Custom Range';
    return { start, end, label };
  }
  return { start: null, end: null, label: 'All Time' };
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// ============================================================================
// MAIN APPLICATION
// ============================================================================

export default function App() {
  // Core persisted state
  const [accounts, setAccounts] = useState<PropAccount[]>(() => safeReadStorage().accounts);
  const [trades, setTrades] = useState<TradeEntry[]>(() => safeReadStorage().trades);
  const [storageBytes, setStorageBytes] = useState<number>(() => getLocalStorageUsageBytes());

  // Global navigation & scope
  const [activeTab, setActiveTab] = useState<AppTab>('analytics');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('ALL');

  // Analytics interval state (shared with Export Center)
  const [interval, setInterval] = useState<AnalyticsInterval>('last_30');
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState<string>(() => new Date().toISOString().slice(0, 10));

  // Modals & overlays
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState<PropAccount | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
  const [includeScreenshotsInPdf, setIncludeScreenshotsInPdf] = useState(true);
  const [lightboxTrade, setLightboxTrade] = useState<TradeEntry | null>(null);
  const [lightboxImageIdx, setLightboxImageIdx] = useState(0);
  const [editingTrade, setEditingTrade] = useState<TradeEntry | null>(null);
  const [deleteTradeConfirm, setDeleteTradeConfirm] = useState<TradeEntry | null>(null);
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState<PropAccount | null>(null);
  const [clearSampleConfirm, setClearSampleConfirm] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Persist accounts & trades safely
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
      localStorage.setItem(STORAGE_KEYS.TRADES, JSON.stringify(trades));
      setStorageBytes(getLocalStorageUsageBytes());
    } catch {
      pushToast('error', 'Storage quota reached. Remove old screenshots or export a backup.');
    }
  }, [accounts, trades, pushToast]);

  // Keep selectedAccountId valid if accounts change
  useEffect(() => {
    if (selectedAccountId !== 'ALL' && !accounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId('ALL');
    }
  }, [accounts, selectedAccountId]);

  const accountMap = useMemo(() => {
    const map = new Map<string, PropAccount>();
    accounts.forEach((a) => map.set(a.id, a));
    return map;
  }, [accounts]);

  const activeAccount = useMemo(
    () => (selectedAccountId === 'ALL' ? null : accountMap.get(selectedAccountId) || null),
    [selectedAccountId, accountMap]
  );

  const hasSampleData = useMemo(
    () => accounts.some((a) => a.isSample) || trades.some((t) => t.isSample),
    [accounts, trades]
  );

  // Trades filtered by global Account Switcher
  const accountScopedTrades = useMemo(() => {
    const filtered =
      selectedAccountId === 'ALL'
        ? trades
        : trades.filter((t) => t.accountId === selectedAccountId);
    return [...filtered].sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
  }, [trades, selectedAccountId]);

  // Trades filtered by Account Switcher + Interval
  const intervalRange = useMemo(
    () => getIntervalRange(interval, customStart, customEnd),
    [interval, customStart, customEnd]
  );

  const intervalScopedTrades = useMemo(() => {
    return accountScopedTrades.filter((t) => {
      const ts = new Date(t.dateTime).getTime();
      if (Number.isNaN(ts)) return false;
      if (intervalRange.start && ts < intervalRange.start.getTime()) return false;
      if (intervalRange.end && ts > intervalRange.end.getTime()) return false;
      return true;
    });
  }, [accountScopedTrades, intervalRange]);

  // ============================================================================
  // ANALYTICS COMPUTATION (ZERO-INPUT SAFE)
  // ============================================================================

  const analytics = useMemo(() => {
    const closedTrades = intervalScopedTrades.filter((t) => t.outcome !== 'Open');
    const chronologicalClosed = [...closedTrades].sort(
      (a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
    );

    const totalTrades = intervalScopedTrades.length;
    const closedCount = closedTrades.length;
    const openCount = totalTrades - closedCount;

    const wins = closedTrades.filter((t) => t.outcome === 'Win');
    const losses = closedTrades.filter((t) => t.outcome === 'Loss');
    const breakEvens = closedTrades.filter((t) => t.outcome === 'Break-Even');

    const grossProfit = wins.reduce((sum, t) => sum + Math.max(0, t.netPnl), 0);
    const grossLossAbs = losses.reduce((sum, t) => sum + Math.abs(Math.min(0, t.netPnl)), 0);
    const netPnl = closedTrades.reduce((sum, t) => sum + t.netPnl, 0);

    const startingCapital = activeAccount
      ? activeAccount.startingBalance
      : accounts.reduce((sum, a) => sum + a.startingBalance, 0);

    const returnPct = startingCapital > 0 ? (netPnl / startingCapital) * 100 : 0;

    // Win Rate excludes Break-Even or counts Wins / closedTrades? Standard trading metric: Wins / Closed trades (or Wins / (Wins+Losses)). Let's use Wins / Closed Trades when closedCount > 0.
    const winRate = closedCount > 0 ? (wins.length / closedCount) * 100 : 0;

    // Profit Factor safe calculation
    const profitFactorNum = grossLossAbs > 0 ? grossProfit / grossLossAbs : null;
    const profitFactorDisplay =
      closedCount === 0
        ? '—'
        : grossLossAbs === 0
          ? grossProfit > 0
            ? 'All Wins'
            : '—'
          : profitFactorNum!.toFixed(2);

    const totalR = closedTrades.reduce((sum, t) => sum + (Number.isFinite(t.rMultiple) ? t.rMultiple : 0), 0);
    const avgR = closedCount > 0 ? totalR / closedCount : 0;
    const expectancyDollar = closedCount > 0 ? netPnl / closedCount : 0;

    // Equity Curve points (chronological)
    let runningPnl = 0;
    let peakPnl = 0;
    let maxDrawdownDollar = 0;
    const equityPoints = chronologicalClosed.map((t, index) => {
      runningPnl += t.netPnl;
      if (runningPnl > peakPnl) peakPnl = runningPnl;
      const dd = peakPnl - runningPnl;
      if (dd > maxDrawdownDollar) maxDrawdownDollar = dd;
      return {
        index: index + 1,
        trade: t,
        cumulativePnl: runningPnl,
      };
    });

    // Account Health / Overall Drawdown against Limit (always computed on full account history to show true current account health)
    const allClosedForAccount = accountScopedTrades
      .filter((t) => t.outcome !== 'Open')
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());

    let totalAccountNetPnl = 0;
    let accountPeakEquity = startingCapital;
    let currentDrawdownFromPeak = 0;
    allClosedForAccount.forEach((t) => {
      totalAccountNetPnl += t.netPnl;
      const eq = startingCapital + totalAccountNetPnl;
      if (eq > accountPeakEquity) accountPeakEquity = eq;
      currentDrawdownFromPeak = Math.max(0, accountPeakEquity - eq);
    });

    // Today's P&L for daily loss monitor
    const todayPrefix = toLocalDateTimeInput(new Date()).slice(0, 10);
    const todayPnl = allClosedForAccount
      .filter((t) => t.dateTime.slice(0, 10) === todayPrefix)
      .reduce((s, t) => s + t.netPnl, 0);

    const maxAllowedDrawdownDollar = activeAccount
      ? (activeAccount.startingBalance * activeAccount.maxOverallDrawdownPct) / 100
      : accounts.reduce((s, a) => s + (a.startingBalance * a.maxOverallDrawdownPct) / 100, 0);

    const maxAllowedDailyLossDollar = activeAccount
      ? (activeAccount.startingBalance * activeAccount.maxDailyLossPct) / 100
      : accounts.reduce((s, a) => s + (a.startingBalance * a.maxDailyLossPct) / 100, 0);

    const drawdownUsedPctOfLimit =
      maxAllowedDrawdownDollar > 0
        ? Math.min(100, (currentDrawdownFromPeak / maxAllowedDrawdownDollar) * 100)
        : 0;

    const currentDrawdownPctOfBalance =
      startingCapital > 0 ? (currentDrawdownFromPeak / startingCapital) * 100 : 0;

    const maxIntervalDrawdownPct =
      startingCapital > 0 ? (maxDrawdownDollar / startingCapital) * 100 : 0;

    // Setup Breakdown
    const setupMap = new Map<
      string,
      { setup: string; trades: number; wins: number; netPnl: number; totalR: number }
    >();
    closedTrades.forEach((t) => {
      const key = t.setupTag.trim() || 'Untagged';
      const cur = setupMap.get(key) || { setup: key, trades: 0, wins: 0, netPnl: 0, totalR: 0 };
      cur.trades += 1;
      if (t.outcome === 'Win') cur.wins += 1;
      cur.netPnl += t.netPnl;
      cur.totalR += t.rMultiple;
      setupMap.set(key, cur);
    });
    const setupStats = Array.from(setupMap.values())
      .map((s) => ({
        ...s,
        winRate: s.trades > 0 ? (s.wins / s.trades) * 100 : 0,
        avgR: s.trades > 0 ? s.totalR / s.trades : 0,
      }))
      .sort((a, b) => b.netPnl - a.netPnl);

    // Session Breakdown
    const sessionStats = SESSIONS.map((sess) => {
      const subset = closedTrades.filter((t) => t.session === sess);
      const w = subset.filter((t) => t.outcome === 'Win').length;
      const pnl = subset.reduce((s, t) => s + t.netPnl, 0);
      return {
        session: sess,
        trades: subset.length,
        wins: w,
        winRate: subset.length > 0 ? (w / subset.length) * 100 : 0,
        netPnl: pnl,
      };
    });

    // Day of Week Breakdown (Mon - Sun)
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayBuckets = dayNames.map((name) => ({ day: name, trades: 0, wins: 0, netPnl: 0 }));
    closedTrades.forEach((t) => {
      const d = new Date(t.dateTime);
      if (!Number.isNaN(d.getTime())) {
        const jsDay = d.getDay(); // 0 Sun .. 6 Sat
        const idx = jsDay === 0 ? 6 : jsDay - 1;
        dayBuckets[idx].trades += 1;
        if (t.outcome === 'Win') dayBuckets[idx].wins += 1;
        dayBuckets[idx].netPnl += t.netPnl;
      }
    });
    const dayStats = dayBuckets.map((d) => ({
      ...d,
      winRate: d.trades > 0 ? (d.wins / d.trades) * 100 : 0,
    }));

    const activeSessions = sessionStats.filter((s) => s.trades > 0);
    const bestSession =
      activeSessions.length > 0
        ? [...activeSessions].sort((a, b) => b.netPnl - a.netPnl)[0]
        : null;
    const worstSession =
      activeSessions.length > 1
        ? [...activeSessions].sort((a, b) => a.netPnl - b.netPnl)[0]
        : null;

    const activeDays = dayStats.filter((d) => d.trades > 0);
    const bestDay =
      activeDays.length > 0 ? [...activeDays].sort((a, b) => b.netPnl - a.netPnl)[0] : null;
    const worstDay =
      activeDays.length > 1 ? [...activeDays].sort((a, b) => a.netPnl - b.netPnl)[0] : null;

    // Discipline / Mistake Audit
    const mistakeMap = new Map<string, { tag: string; trades: number; netPnl: number }>();
    closedTrades.forEach((t) => {
      const key = t.mistakeTag.trim() || 'Followed Plan';
      const cur = mistakeMap.get(key) || { tag: key, trades: 0, netPnl: 0 };
      cur.trades += 1;
      cur.netPnl += t.netPnl;
      mistakeMap.set(key, cur);
    });
    const disciplineStats = Array.from(mistakeMap.values())
      .map((m) => ({
        ...m,
        sharePct: closedCount > 0 ? (m.trades / closedCount) * 100 : 0,
      }))
      .sort((a, b) => a.netPnl - b.netPnl);

    const errorImpactDollar = disciplineStats
      .filter((d) => d.tag !== 'Followed Plan')
      .reduce((s, d) => s + d.netPnl, 0);

    return {
      totalTrades,
      closedCount,
      openCount,
      winsCount: wins.length,
      lossesCount: losses.length,
      breakEvenCount: breakEvens.length,
      grossProfit,
      grossLossAbs,
      netPnl,
      startingCapital,
      returnPct,
      winRate,
      profitFactorDisplay,
      avgR,
      expectancyDollar,
      equityPoints,
      maxDrawdownDollar,
      maxIntervalDrawdownPct,
      currentDrawdownFromPeak,
      currentDrawdownPctOfBalance,
      maxAllowedDrawdownDollar,
      drawdownUsedPctOfLimit,
      todayPnl,
      maxAllowedDailyLossDollar,
      setupStats,
      sessionStats,
      dayStats,
      bestSession,
      worstSession,
      bestDay,
      worstDay,
      disciplineStats,
      errorImpactDollar,
      totalAccountNetPnl,
    };
  }, [intervalScopedTrades, accountScopedTrades, activeAccount, accounts]);

  // ============================================================================
  // HANDLERS: ACCOUNTS, TRADES, EXPORTS
  // ============================================================================

  const handleSaveAccount = (data: Omit<PropAccount, 'id' | 'createdAt'>) => {
    if (editingAccount) {
      setAccounts((prev) =>
        prev.map((a) => (a.id === editingAccount.id ? { ...a, ...data, isSample: false } : a))
      );
      pushToast('success', `Updated "${data.name}".`);
    } else {
      const newAcc: PropAccount = {
        ...data,
        id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        isSample: false,
      };
      setAccounts((prev) => [...prev, newAcc]);
      setSelectedAccountId(newAcc.id);
      pushToast('success', `Added account "${newAcc.name}".`);
    }
    setEditingAccount(null);
    setShowAccountModal(false);
  };

  const handleDeleteAccount = (account: PropAccount) => {
    setAccounts((prev) => prev.filter((a) => a.id !== account.id));
    setTrades((prev) => prev.filter((t) => t.accountId !== account.id));
    setDeleteAccountConfirm(null);
    pushToast('info', `Deleted "${account.name}" and its trades.`);
  };

  const handleClearSampleData = () => {
    setAccounts((prev) => prev.filter((a) => !a.isSample));
    setTrades((prev) => prev.filter((t) => !t.isSample));
    localStorage.setItem(STORAGE_KEYS.SEEDED, 'true');
    setClearSampleConfirm(false);
    pushToast('success', 'Sample accounts and trades cleared.');
  };

  const handleAddTrade = (trade: Omit<TradeEntry, 'id'>) => {
    const newTrade: TradeEntry = {
      ...trade,
      id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      isSample: false,
    };
    setTrades((prev) => [newTrade, ...prev]);
    pushToast('success', `Logged ${newTrade.direction} ${newTrade.symbol}.`);
  };

  const handleUpdateTrade = (updated: TradeEntry) => {
    setTrades((prev) => prev.map((t) => (t.id === updated.id ? { ...updated, isSample: false } : t)));
    setEditingTrade(null);
    pushToast('success', `Updated ${updated.symbol} trade.`);
  };

  const handleDeleteTrade = (trade: TradeEntry) => {
    setTrades((prev) => prev.filter((t) => t.id !== trade.id));
    setDeleteTradeConfirm(null);
    pushToast('info', `Removed ${trade.symbol} entry.`);
  };

  const handleExportCsv = () => {
    const accountLabel = activeAccount
      ? activeAccount.name.replace(/[^a-zA-Z0-9_-]+/g, '_')
      : 'All_Accounts';
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `PropFirm_Journal_${accountLabel}_${dateStamp}.csv`;

    const headers = [
      'Date',
      'Time',
      'Session',
      'Account',
      'Prop Firm',
      'Phase',
      'Symbol',
      'Direction',
      'Lot Size',
      'Risk ($)',
      'Risk (%)',
      'Entry Price',
      'Stop Loss',
      'Take Profit',
      'Setup Tag',
      'Outcome',
      'Net P&L ($)',
      'R-Multiple',
      'Mistake / Discipline Tag',
      'Screenshots Count',
      'Notes',
    ];

    const rows = intervalScopedTrades.map((t) => {
      const acc = accountMap.get(t.accountId);
      const dt = t.dateTime.split('T');
      return [
        dt[0] || '',
        dt[1] || '',
        t.session,
        acc?.name || 'Unknown Account',
        acc?.firm || '',
        acc?.phase || '',
        t.symbol,
        t.direction,
        t.lotSize,
        t.riskAmount.toFixed(2),
        t.riskPct.toFixed(2),
        t.entryPrice,
        t.stopLoss,
        t.takeProfit,
        t.setupTag,
        t.outcome,
        t.netPnl.toFixed(2),
        t.rMultiple.toFixed(2),
        t.mistakeTag,
        t.screenshots.length,
        t.notes,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast('success', `Exported ${intervalScopedTrades.length} trades to CSV.`);
  };

  const handleExportJsonBackup = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      accounts,
      trades,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PropFirm_Journal_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast('success', 'Full JSON backup downloaded.');
  };

  const handleImportJsonBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.trades)) {
          pushToast('error', 'Invalid backup file format.');
          return;
        }
        const validAccounts: PropAccount[] = parsed.accounts.filter(
          (a: unknown): a is PropAccount =>
            Boolean(a && typeof a === 'object' && 'id' in a && 'name' in a && 'startingBalance' in a)
        );
        const validTrades: TradeEntry[] = parsed.trades.filter(
          (t: unknown): t is TradeEntry =>
            Boolean(t && typeof t === 'object' && 'id' in t && 'accountId' in t && 'symbol' in t)
        );
        setAccounts(validAccounts);
        setTrades(validTrades);
        localStorage.setItem(STORAGE_KEYS.SEEDED, 'true');
        setSelectedAccountId('ALL');
        pushToast(
          'success',
          `Restored ${validAccounts.length} accounts and ${validTrades.length} trades.`
        );
      } catch {
        pushToast('error', 'Could not parse JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handlePrintPdf = () => {
    setShowExportModal(false);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const openLightbox = (trade: TradeEntry, imageIndex = 0) => {
    if (!trade.screenshots.length) return;
    setLightboxTrade(trade);
    setLightboxImageIdx(Math.min(imageIndex, trade.screenshots.length - 1));
  };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <>
      {/* MAIN DARK-MODE WORKSPACE (HIDDEN WHEN PRINTING) */}
      <div className="no-print min-h-screen bg-slate-950 text-slate-100 flex flex-col">
        {/* STICKY TOP BAR */}
        <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            {/* Brand Wordmark */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <span className="text-sm sm:text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap truncate">
                PropFirm Trade Journal
              </span>
            </div>

            {/* Right Controls: Account Switcher + Add Account + Export */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative">
                <select
                  aria-label="Active Account Switcher"
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="appearance-none bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-100 text-xs sm:text-sm font-medium rounded-lg pl-3 pr-8 py-1.5 max-w-[160px] sm:max-w-[230px] truncate focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer transition-colors"
                >
                  <option value="ALL">All Accounts (Combined)</option>
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} · {acc.phase}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingAccount(null);
                  setShowAccountModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 cursor-pointer"
                title="Add or manage prop firm accounts"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Add Account</span>
              </button>

              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Export & Backup</span>
                <span className="md:hidden">Export</span>
              </button>
            </div>
          </div>
        </header>

        {/* MAIN CONTENT CONTAINER */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
          {/* ACCOUNT CONTEXT BAR + 3 NAVIGATION TABS */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            {/* 3 Primary Navigation Tabs */}
            <nav
              aria-label="Journal Sections"
              className="inline-flex items-center p-1 bg-slate-900 border border-slate-800 rounded-xl self-start max-w-full overflow-x-auto"
            >
              <button
                type="button"
                onClick={() => setActiveTab('log')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'log'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <PlusCircle className="w-4 h-4 text-emerald-400" />
                <span>Log Trade</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'history'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ListOrdered className="w-4 h-4 text-slate-300" />
                <span>Trade Log</span>
                <span className="font-mono-tabular text-xs text-slate-400">
                  ({accountScopedTrades.length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'analytics'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BarChart3 className="w-4 h-4 text-slate-300" />
                <span>Performance Review</span>
              </button>
            </nav>

            {/* Active Account Metadata Strip (Unboxed Typography) */}
            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-x-4 gap-y-2 text-xs sm:text-sm">
              {activeAccount ? (
                <div className="flex flex-wrap items-center gap-2 text-slate-400">
                  <span className="font-medium text-slate-200">{activeAccount.firm}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeAccount.phase}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-slate-200">
                    {formatCurrency(activeAccount.startingBalance)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    DD {activeAccount.maxOverallDrawdownPct}% / Daily {activeAccount.maxDailyLossPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAccount(activeAccount);
                      setShowAccountModal(true);
                    }}
                    className="ml-1 text-emerald-400 hover:text-emerald-300 font-medium whitespace-nowrap cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 text-slate-400">
                  <span className="font-medium text-slate-200">
                    {accounts.length} {accounts.length === 1 ? 'Account' : 'Accounts'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Combined Capital</span>
                  <span className="font-mono-tabular text-slate-200">
                    {formatCurrency(accounts.reduce((s, a) => s + a.startingBalance, 0))}
                  </span>
                </div>
              )}

              {hasSampleData && (
                <button
                  type="button"
                  onClick={() => setClearSampleConfirm(true)}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300 underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Clear Sample Data
                </button>
              )}
            </div>
          </div>

          {/* EMPTY ACCOUNTS GUARD */}
          {accounts.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 sm:p-12 text-center max-w-xl mx-auto my-8">
              <Building2 className="w-10 h-10 text-slate-500 mx-auto mb-3" />
              <h2 className="text-lg font-semibold text-slate-100">No Prop Firm Accounts Yet</h2>
              <p className="text-sm text-slate-400 mt-1.5 mb-6">
                Create your first proprietary trading firm account to start logging MT5 executions,
                tracking risk limits, and generating performance reports.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingAccount(null);
                  setShowAccountModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Account</span>
              </button>
            </div>
          ) : (
            <>
              {/* TAB A: LOG TRADE */}
              {activeTab === 'log' && (
                <LogTradeTab
                  accounts={accounts}
                  defaultAccountId={selectedAccountId === 'ALL' ? accounts[0].id : selectedAccountId}
                  onSubmit={handleAddTrade}
                  onToast={pushToast}
                  onInspectImage={(dataUrl) => {
                    const previewTrade: TradeEntry = {
                      id: 'preview',
                      accountId: accounts[0].id,
                      dateTime: toLocalDateTimeInput(new Date()),
                      session: 'London',
                      symbol: 'Screenshot Preview',
                      direction: 'BUY',
                      lotSize: 0,
                      riskAmount: 0,
                      riskPct: 0,
                      entryPrice: '',
                      stopLoss: '',
                      takeProfit: '',
                      setupTag: 'Preview',
                      outcome: 'Open',
                      netPnl: 0,
                      rMultiple: 0,
                      mistakeTag: 'Followed Plan',
                      notes: '',
                      screenshots: [{ id: 'p1', label: 'Entry', dataUrl, sizeBytes: 0 }],
                    };
                    openLightbox(previewTrade, 0);
                  }}
                />
              )}

              {/* TAB B: TRADE LOG */}
              {activeTab === 'history' && (
                <TradeLogTab
                  trades={accountScopedTrades}
                  accountMap={accountMap}
                  showAccountCol={selectedAccountId === 'ALL'}
                  onOpenLightbox={openLightbox}
                  onEditTrade={(trade) => setEditingTrade(trade)}
                  onDeleteTrade={(trade) => setDeleteTradeConfirm(trade)}
                  onGoToLog={() => setActiveTab('log')}
                />
              )}

              {/* TAB C: PERFORMANCE REVIEW */}
              {activeTab === 'analytics' && (
                <PerformanceReviewTab
                  analytics={analytics}
                  interval={interval}
                  onIntervalChange={setInterval}
                  customStart={customStart}
                  onCustomStartChange={setCustomStart}
                  customEnd={customEnd}
                  onCustomEndChange={setCustomEnd}
                  intervalLabel={intervalRange.label}
                  activeAccount={activeAccount}
                  onGoToLog={() => setActiveTab('log')}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* ===================================================================== */}
      {/* DEDICATED PRINT-ONLY LIGHT MODE PDF PERFORMANCE REPORT                 */}
      {/* ===================================================================== */}
      <PrintablePdfReport
        activeAccount={activeAccount}
        accounts={accounts}
        accountMap={accountMap}
        intervalLabel={intervalRange.label}
        analytics={analytics}
        trades={intervalScopedTrades}
        includeScreenshots={includeScreenshotsInPdf}
      />

      {/* ===================================================================== */}
      {/* MODALS & OVERLAYS                                                      */}
      {/* ===================================================================== */}

      {/* ACCOUNT MANAGER / ADD / EDIT MODAL */}
      {showAccountModal && (
        <AccountModal
          accounts={accounts}
          editingAccount={editingAccount}
          onClose={() => {
            setShowAccountModal(false);
            setEditingAccount(null);
          }}
          onSave={handleSaveAccount}
          onSelectEdit={(acc) => setEditingAccount(acc)}
          onRequestDelete={(acc) => setDeleteAccountConfirm(acc)}
        />
      )}

      {/* EDIT / CLOSE TRADE MODAL */}
      {editingTrade && (
        <EditTradeModal
          trade={editingTrade}
          accounts={accounts}
          onClose={() => setEditingTrade(null)}
          onSave={handleUpdateTrade}
          onToast={pushToast}
        />
      )}

      {/* SCREENSHOT LIGHTBOX */}
      {lightboxTrade && (
        <ScreenshotLightbox
          trade={lightboxTrade}
          account={accountMap.get(lightboxTrade.accountId)}
          initialIndex={lightboxImageIdx}
          onClose={() => setLightboxTrade(null)}
        />
      )}

      {/* EXPORT & BACKUP CENTER MODAL */}
      {showExportModal && (
        <ExportBackupModal
          scopeName={activeAccount ? `${activeAccount.name} (${activeAccount.firm})` : 'All Accounts (Combined)'}
          intervalLabel={intervalRange.label}
          scopedTradeCount={intervalScopedTrades.length}
          storageBytes={storageBytes}
          hasSampleData={hasSampleData}
          includeScreenshotsInPdf={includeScreenshotsInPdf}
          onToggleScreenshotsInPdf={setIncludeScreenshotsInPdf}
          onExportCsv={handleExportCsv}
          onPrintPdf={handlePrintPdf}
          onPreviewPdf={() => {
            setShowExportModal(false);
            setShowPdfPreviewModal(true);
          }}
          onExportJson={handleExportJsonBackup}
          onImportJson={handleImportJsonBackup}
          onRequestClearSample={() => {
            setShowExportModal(false);
            setClearSampleConfirm(true);
          }}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* IN-APP LIGHT-MODE PDF REPORT PREVIEW MODAL */}
      {showPdfPreviewModal && (
        <div className="no-print fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                  PDF Performance Report Preview
                </h3>
                <p className="text-xs text-slate-400">
                  Formatted in print-ready light mode · Save as PDF from your browser print dialog
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPdfPreviewModal(false);
                    setTimeout(() => window.print(), 150);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-medium cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPdfPreviewModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                  aria-label="Close preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto p-4 sm:p-6 bg-slate-950">
              <div className="bg-white text-slate-900 rounded-lg p-6 sm:p-10 max-w-4xl mx-auto shadow-xl">
                <ReportDocumentBody
                  activeAccount={activeAccount}
                  accounts={accounts}
                  accountMap={accountMap}
                  intervalLabel={intervalRange.label}
                  analytics={analytics}
                  trades={intervalScopedTrades}
                  includeScreenshots={includeScreenshotsInPdf}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOGS */}
      {deleteTradeConfirm && (
        <ConfirmModal
          title="Delete Trade Entry?"
          description={`Remove ${deleteTradeConfirm.direction} ${deleteTradeConfirm.symbol} (${formatCurrency(deleteTradeConfirm.netPnl, true)}) from your journal? This cannot be undone.`}
          confirmLabel="Delete Trade"
          onCancel={() => setDeleteTradeConfirm(null)}
          onConfirm={() => handleDeleteTrade(deleteTradeConfirm)}
        />
      )}

      {deleteAccountConfirm && (
        <ConfirmModal
          title="Delete Prop Account?"
          description={`Delete "${deleteAccountConfirm.name}" and all trades logged under it? Export a backup first if you want to keep a copy.`}
          confirmLabel="Delete Account"
          onCancel={() => setDeleteAccountConfirm(null)}
          onConfirm={() => handleDeleteAccount(deleteAccountConfirm)}
        />
      )}

      {clearSampleConfirm && (
        <ConfirmModal
          title="Clear Sample Data?"
          description="This will remove the pre-populated sample accounts and sample trades while preserving any custom accounts or trades you created."
          confirmLabel="Clear Sample Data"
          onCancel={() => setClearSampleConfirm(false)}
          onConfirm={handleClearSampleData}
        />
      )}

      {/* TOAST NOTIFICATIONS */}
      <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg border text-sm font-medium shadow-lg ${
              toast.type === 'success'
                ? 'bg-slate-900 border-emerald-500/40 text-emerald-300'
                : toast.type === 'error'
                  ? 'bg-slate-900 border-rose-500/40 text-rose-300'
                  : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <Database className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        ))}
      </div>
    </>
  );
}

// ============================================================================
// TAB A: LOG TRADE (FAST ENTRY FORM)
// ============================================================================

interface LogTradeTabProps {
  accounts: PropAccount[];
  defaultAccountId: string;
  onSubmit: (trade: Omit<TradeEntry, 'id'>) => void;
  onToast: (type: ToastMessage['type'], text: string) => void;
  onInspectImage: (dataUrl: string) => void;
}

function LogTradeTab({
  accounts,
  defaultAccountId,
  onSubmit,
  onToast,
  onInspectImage,
}: LogTradeTabProps) {
  const [accountId, setAccountId] = useState<string>(defaultAccountId);
  const [dateTime, setDateTime] = useState<string>(() => toLocalDateTimeInput(new Date()));
  const [session, setSession] = useState<TradingSession>('London');
  const [symbol, setSymbol] = useState<string>('XAUUSD');
  const [direction, setDirection] = useState<TradeDirection>('BUY');
  const [lotSize, setLotSize] = useState<string>('1.00');
  const [riskAmount, setRiskAmount] = useState<string>('100');
  const [riskPct, setRiskPct] = useState<string>('1.00');
  const [entryPrice, setEntryPrice] = useState<string>('');
  const [stopLoss, setStopLoss] = useState<string>('');
  const [takeProfit, setTakeProfit] = useState<string>('');
  const [setupTag, setSetupTag] = useState<string>('Liquidity Sweep');
  const [customSetup, setCustomSetup] = useState<string>('');
  const [outcome, setOutcome] = useState<TradeOutcome>('Win');
  const [netPnlInput, setNetPnlInput] = useState<string>('200');
  const [mistakeTag, setMistakeTag] = useState<string>('Followed Plan');
  const [notes, setNotes] = useState<string>('');
  const [screenshots, setScreenshots] = useState<TradeScreenshot[]>([]);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (defaultAccountId && accounts.some((a) => a.id === defaultAccountId)) {
      setAccountId(defaultAccountId);
    }
  }, [defaultAccountId, accounts]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) || accounts[0],
    [accounts, accountId]
  );

  // Sync Risk % when Risk $ changes
  const handleRiskAmountChange = (val: string) => {
    setRiskAmount(val);
    const num = parseFloat(val);
    if (selectedAccount && selectedAccount.startingBalance > 0 && Number.isFinite(num)) {
      setRiskPct(((num / selectedAccount.startingBalance) * 100).toFixed(2));
    }
  };

  // Sync Risk $ when Risk % changes
  const handleRiskPctChange = (val: string) => {
    setRiskPct(val);
    const pct = parseFloat(val);
    if (selectedAccount && selectedAccount.startingBalance > 0 && Number.isFinite(pct)) {
      setRiskAmount(((selectedAccount.startingBalance * pct) / 100).toFixed(2));
    }
  };

  // Recompute Risk % when account changes
  const handleAccountSelect = (newId: string) => {
    setAccountId(newId);
    const acc = accounts.find((a) => a.id === newId);
    const amt = parseFloat(riskAmount);
    if (acc && acc.startingBalance > 0 && Number.isFinite(amt)) {
      setRiskPct(((amt / acc.startingBalance) * 100).toFixed(2));
    }
  };

  // Enforce Outcome sign convention on Net P&L
  const handleOutcomeChange = (next: TradeOutcome) => {
    setOutcome(next);
    const parsed = parseFloat(netPnlInput);
    if (next === 'Break-Even' || next === 'Open') {
      setNetPnlInput('0');
    } else if (next === 'Loss') {
      if (Number.isFinite(parsed) && parsed > 0) {
        setNetPnlInput(String(-Math.abs(parsed)));
      } else if (!Number.isFinite(parsed) || parsed === 0) {
        const risk = parseFloat(riskAmount);
        setNetPnlInput(Number.isFinite(risk) && risk > 0 ? String(-Math.abs(risk)) : '-100');
      }
    } else if (next === 'Win') {
      if (Number.isFinite(parsed) && parsed < 0) {
        setNetPnlInput(String(Math.abs(parsed)));
      } else if (!Number.isFinite(parsed) || parsed === 0) {
        const risk = parseFloat(riskAmount);
        setNetPnlInput(Number.isFinite(risk) && risk > 0 ? String(Math.abs(risk) * 2) : '200');
      }
    }
  };

  const handleNetPnlChange = (val: string) => {
    if (outcome === 'Loss') {
      const cleaned = val.replace(/[^0-9.]/g, '');
      setNetPnlInput(cleaned ? `-${cleaned}` : '');
    } else if (outcome === 'Win') {
      const cleaned = val.replace(/[^0-9.]/g, '');
      setNetPnlInput(cleaned);
    } else {
      setNetPnlInput(val);
    }
  };

  const normalizedNetPnl = useMemo(() => {
    if (outcome === 'Break-Even' || outcome === 'Open') return 0;
    const n = parseFloat(netPnlInput);
    if (!Number.isFinite(n)) return 0;
    return outcome === 'Loss' ? -Math.abs(n) : Math.abs(n);
  }, [outcome, netPnlInput]);

  const numericRisk = useMemo(() => {
    const r = parseFloat(riskAmount);
    return Number.isFinite(r) && r >= 0 ? r : 0;
  }, [riskAmount]);

  const liveRMultiple = useMemo(
    () => calcRMultiple(normalizedNetPnl, numericRisk, outcome),
    [normalizedNetPnl, numericRisk, outcome]
  );

  // Process image files (upload / drop / paste)
  const processImageFiles = useCallback(
    async (files: File[] | Blob[]) => {
      if (screenshots.length >= 2) {
        onToast('info', 'Maximum 2 screenshots (Entry & Exit) per trade.');
        return;
      }
      const remaining = 2 - screenshots.length;
      const toProcess = Array.from(files).slice(0, remaining);
      if (!toProcess.length) return;

      setIsCompressing(true);
      try {
        const nextItems: TradeScreenshot[] = [];
        for (let i = 0; i < toProcess.length; i++) {
          const blob = toProcess[i];
          if (!blob.type.startsWith('image/')) continue;
          const compressed = await compressImageToJpeg(blob);
          const hasEntry = screenshots.some((s) => s.label === 'Entry') || nextItems.some((s) => s.label === 'Entry');
          nextItems.push({
            id: `img_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
            label: hasEntry ? 'Exit' : 'Entry',
            dataUrl: compressed.dataUrl,
            sizeBytes: compressed.sizeBytes,
          });
        }
        if (nextItems.length > 0) {
          setScreenshots((prev) => [...prev, ...nextItems].slice(0, 2));
          onToast('success', `Compressed & attached ${nextItems.length} screenshot${nextItems.length > 1 ? 's' : ''}.`);
        }
      } catch {
        onToast('error', 'Failed to process image. Try a standard PNG, JPG, or WebP.');
      } finally {
        setIsCompressing(false);
      }
    },
    [screenshots, onToast]
  );

  // Global clipboard paste listener while Log Trade tab is mounted
  useEffect(() => {
    const onGlobalPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageBlobs: Blob[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (blob) imageBlobs.push(blob);
        }
      }
      if (imageBlobs.length > 0) {
        e.preventDefault();
        processImageFiles(imageBlobs);
      }
    };
    window.addEventListener('paste', onGlobalPaste);
    return () => window.removeEventListener('paste', onGlobalPaste);
  }, [processImageFiles]);

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) {
      onToast('error', 'Please create an account first.');
      return;
    }
    const cleanSymbol = symbol.trim().toUpperCase();
    if (!cleanSymbol) {
      onToast('error', 'Enter a trading symbol (e.g., XAUUSD).');
      return;
    }

    const finalSetup =
      setupTag === '__custom__' ? customSetup.trim() || 'Custom Setup' : setupTag;

    onSubmit({
      accountId: selectedAccount.id,
      dateTime: dateTime || toLocalDateTimeInput(new Date()),
      session,
      symbol: cleanSymbol,
      direction,
      lotSize: Math.max(0, parseFloat(lotSize) || 0),
      riskAmount: numericRisk,
      riskPct: Math.max(0, parseFloat(riskPct) || 0),
      entryPrice: entryPrice.trim(),
      stopLoss: stopLoss.trim(),
      takeProfit: takeProfit.trim(),
      setupTag: finalSetup,
      outcome,
      netPnl: normalizedNetPnl,
      rMultiple: liveRMultiple,
      mistakeTag,
      notes: notes.trim(),
      screenshots,
    });

    // Reset transient fields while preserving account/risk defaults for fast multi-trade entry
    setDateTime(toLocalDateTimeInput(new Date()));
    setEntryPrice('');
    setStopLoss('');
    setTakeProfit('');
    setNotes('');
    setScreenshots([]);
  };

  return (
    <form onSubmit={handleSubmitForm} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT 8 COLUMNS: STRUCTURED EXECUTION FORM */}
      <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-slate-100">
              Log MT5 Execution
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Fast trade entry with automatic R-multiple calculation and screenshot compression.
            </p>
          </div>
        </div>

        {/* ROW 1: ACCOUNT, DATE/TIME, SESSION */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Prop Account
            </label>
            <select
              value={accountId}
              onChange={(e) => handleAccountSelect(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({acc.firm} · {formatCurrency(acc.startingBalance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Execution Date & Time
            </label>
            <input
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* ROW 2: SESSION, SYMBOL, DIRECTION */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-5">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Trading Session
            </label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {SESSIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSession(s)}
                  className={`py-1.5 px-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    session === s
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {s === 'New York' ? 'NY' : s}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Symbol (MT5 Suffixes Supported)
            </label>
            <input
              type="text"
              list="mt5-symbols"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="e.g. XAUUSD, EURUSD.pro"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular uppercase text-slate-100 placeholder:text-slate-600 placeholder:normal-case focus:outline-none focus:border-emerald-500"
            />
            <datalist id="mt5-symbols">
              {MT5_SYMBOL_SUGGESTIONS.map((sym) => (
                <option key={sym} value={sym} />
              ))}
            </datalist>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Direction
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDirection('BUY')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  direction === 'BUY'
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                BUY
              </button>
              <button
                type="button"
                onClick={() => setDirection('SELL')}
                className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  direction === 'SELL'
                    ? 'bg-rose-500/15 border-rose-500 text-rose-400'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                SELL
              </button>
            </div>
          </div>
        </div>

        {/* ROW 3: EXECUTION & RISK */}
        <div className="pt-2 border-t border-slate-800/80 space-y-4">
          <h2 className="text-xs font-semibold text-slate-400 tracking-wide">
            Execution & Risk Parameters
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Lot Size
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Risk Amount ($)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={riskAmount}
                onChange={(e) => handleRiskAmountChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Risk (%)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={riskPct}
                onChange={(e) => handleRiskPctChange(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* OPTIONAL PRICE LEVELS */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Entry Price (Optional)
              </label>
              <input
                type="text"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                placeholder="e.g. 2648.50"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Stop Loss (Optional)
              </label>
              <input
                type="text"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                placeholder="e.g. 2645.00"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Take Profit (Optional)
              </label>
              <input
                type="text"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                placeholder="e.g. 2658.00"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* ROW 4: OUTCOME & NET P&L */}
        <div className="pt-2 border-t border-slate-800/80 space-y-4">
          <h2 className="text-xs font-semibold text-slate-400 tracking-wide">
            Outcome & Strategy
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Trade Outcome
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                {(['Win', 'Loss', 'Break-Even', 'Open'] as TradeOutcome[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleOutcomeChange(st)}
                    className={`py-1.5 px-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                      outcome === st
                        ? st === 'Win'
                          ? 'bg-emerald-600 text-white'
                          : st === 'Loss'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st === 'Break-Even' ? 'B/E' : st}
                  </button>
                ))}
              </div>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Net P&L ($)
              </label>
              <input
                type="text"
                inputMode="decimal"
                disabled={outcome === 'Break-Even' || outcome === 'Open'}
                value={outcome === 'Break-Even' || outcome === 'Open' ? '0' : netPnlInput}
                onChange={(e) => handleNetPnlChange(e.target.value)}
                className={`w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular focus:outline-none focus:border-emerald-500 disabled:opacity-50 ${
                  outcome === 'Win'
                    ? 'text-emerald-400'
                    : outcome === 'Loss'
                      ? 'text-rose-400'
                      : 'text-slate-200'
                }`}
              />
            </div>

            <div className="sm:col-span-3">
              <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between">
                <span className="text-xs text-slate-400">R-Multiple</span>
                <span
                  className={`text-sm font-semibold font-mono-tabular ${
                    liveRMultiple > 0
                      ? 'text-emerald-400'
                      : liveRMultiple < 0
                        ? 'text-rose-400'
                        : 'text-slate-300'
                  }`}
                >
                  {formatR(liveRMultiple)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Setup / Strategy Tag
              </label>
              <select
                value={setupTag}
                onChange={(e) => setSetupTag(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {SETUP_PRESETS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
                <option value="__custom__">Custom Setup...</option>
              </select>
              {setupTag === '__custom__' && (
                <input
                  type="text"
                  value={customSetup}
                  onChange={(e) => setCustomSetup(e.target.value)}
                  placeholder="Enter setup name"
                  className="mt-2 w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Mistake / Discipline Tag
              </label>
              <select
                value={mistakeTag}
                onChange={(e) => setMistakeTag(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              >
                {MISTAKE_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Trade Execution Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Higher timeframe bias, entry trigger, management decisions, or emotional observations..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 resize-y"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              setEntryPrice('');
              setStopLoss('');
              setTakeProfit('');
              setNotes('');
              setScreenshots([]);
            }}
            className="px-4 py-2 rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 text-sm font-medium transition-colors cursor-pointer"
          >
            Clear Fields
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Save Trade Entry</span>
          </button>
        </div>
      </div>

      {/* RIGHT 4 COLUMNS: SCREENSHOT DROPZONE + PREVIEW */}
      <div className="lg:col-span-4 space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Trade Screenshots</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Entry & Exit charts · Auto-compressed (1200px JPEG)
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-slate-400">
              {screenshots.length}/2
            </span>
          </div>

          {/* Drag & Drop / Paste Box */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                processImageFiles(Array.from(e.dataTransfer.files));
              }
            }}
            onClick={() => screenshots.length < 2 && fileInputRef.current?.click()}
            className={`border border-dashed rounded-xl p-5 text-center transition-colors ${
              screenshots.length >= 2
                ? 'border-slate-800 bg-slate-950/50 opacity-60 cursor-not-allowed'
                : isDragging
                  ? 'border-emerald-400 bg-emerald-500/10 cursor-pointer'
                  : 'border-slate-700 hover:border-slate-500 bg-slate-950 cursor-pointer'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  processImageFiles(Array.from(e.target.files));
                  e.target.value = '';
                }
              }}
            />
            <Camera className="w-7 h-7 text-slate-400 mx-auto mb-2" />
            <p className="text-xs font-medium text-slate-200">
              {isCompressing
                ? 'Compressing image...'
                : screenshots.length >= 2
                  ? 'Maximum 2 screenshots attached'
                  : 'Click, drop chart, or press Ctrl+V to paste'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Supports PNG, JPG, WebP · Stored locally
            </p>
          </div>

          {/* Thumbnail Previews */}
          {screenshots.length > 0 && (
            <div className="space-y-3">
              {screenshots.map((shot, idx) => (
                <div
                  key={shot.id}
                  className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden"
                >
                  <div className="relative group">
                    <img
                      src={shot.dataUrl}
                      alt={`${shot.label} trade chart`}
                      onClick={() => onInspectImage(shot.dataUrl)}
                      className="w-full h-36 object-cover cursor-zoom-in"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setScreenshots((prev) => prev.filter((item) => item.id !== shot.id))
                      }
                      aria-label={`Remove ${shot.label} screenshot`}
                      className="absolute top-2 right-2 p-1.5 rounded-md bg-slate-950/85 hover:bg-rose-600 text-slate-200 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between text-xs border-t border-slate-800">
                    <div className="flex items-center gap-2">
                      <select
                        value={shot.label}
                        onChange={(e) => {
                          const label = e.target.value as 'Entry' | 'Exit';
                          setScreenshots((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, label } : s))
                          );
                        }}
                        className="bg-slate-900 border border-slate-800 rounded px-2 py-0.5 text-xs text-slate-200"
                      >
                        <option value="Entry">Before / Entry</option>
                        <option value="Exit">After / Exit</option>
                      </select>
                    </div>
                    <span className="font-mono-tabular text-slate-400">
                      {formatBytes(shot.sizeBytes)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LIVE RISK SUMMARY CARD */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-xs font-semibold text-slate-400 tracking-wide">
            Pre-Save Position Snapshot
          </h3>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Account</span>
              <span className="font-medium text-slate-200 truncate max-w-[180px]">
                {selectedAccount?.name || '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Risk Exposure</span>
              <span className="font-mono-tabular text-slate-200">
                {formatCurrency(numericRisk)} ({Number(riskPct || 0).toFixed(2)}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Expected Outcome</span>
              <span
                className={`font-mono-tabular font-semibold ${
                  normalizedNetPnl > 0
                    ? 'text-emerald-400'
                    : normalizedNetPnl < 0
                      ? 'text-rose-400'
                      : 'text-slate-300'
                }`}
              >
                {outcome === 'Open' ? 'Open Position' : `${formatCurrency(normalizedNetPnl, true)} (${formatR(liveRMultiple)})`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

// ============================================================================
// TAB B: TRADE LOG (FILTERABLE HISTORY)
// ============================================================================

interface TradeLogTabProps {
  trades: TradeEntry[];
  accountMap: Map<string, PropAccount>;
  showAccountCol: boolean;
  onOpenLightbox: (trade: TradeEntry, idx?: number) => void;
  onEditTrade: (trade: TradeEntry) => void;
  onDeleteTrade: (trade: TradeEntry) => void;
  onGoToLog: () => void;
}

function TradeLogTab({
  trades,
  accountMap,
  showAccountCol,
  onOpenLightbox,
  onEditTrade,
  onDeleteTrade,
  onGoToLog,
}: TradeLogTabProps) {
  const [outcomeFilter, setOutcomeFilter] = useState<'All' | TradeOutcome>('All');
  const [setupFilter, setSetupFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const availableSetups = useMemo(() => {
    const set = new Set<string>();
    trades.forEach((t) => {
      if (t.setupTag) set.add(t.setupTag);
    });
    return Array.from(set).sort();
  }, [trades]);

  const filteredTrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trades.filter((t) => {
      if (outcomeFilter !== 'All' && t.outcome !== outcomeFilter) return false;
      if (setupFilter !== 'ALL' && t.setupTag !== setupFilter) return false;
      if (q) {
        const accName = accountMap.get(t.accountId)?.name.toLowerCase() || '';
        const matches =
          t.symbol.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.setupTag.toLowerCase().includes(q) ||
          t.mistakeTag.toLowerCase().includes(q) ||
          accName.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [trades, outcomeFilter, setupFilter, searchQuery, accountMap]);

  const filteredNetPnl = useMemo(
    () =>
      filteredTrades
        .filter((t) => t.outcome !== 'Open')
        .reduce((s, t) => s + t.netPnl, 0),
    [filteredTrades]
  );

  return (
    <div className="space-y-4">
      {/* FILTER BAR */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Outcome Filter Segmented Buttons */}
          <div className="inline-flex items-center p-1 bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto max-w-full">
            {(['All', 'Win', 'Loss', 'Open', 'Break-Even'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setOutcomeFilter(status)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  outcomeFilter === status
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {status === 'Break-Even' ? 'B/E' : status}
              </button>
            ))}
          </div>

          {/* Setup Filter */}
          <select
            aria-label="Filter by Setup Tag"
            value={setupFilter}
            onChange={(e) => setSetupFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="ALL">All Setups</option>
            {availableSetups.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search symbol or notes..."
              className="w-full sm:w-56 bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Filtered Summary */}
          <div className="flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap">
            <span className="font-mono-tabular">{filteredTrades.length} trades</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono-tabular font-semibold ${
                filteredNetPnl > 0
                  ? 'text-emerald-400'
                  : filteredNetPnl < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
              }`}
            >
              {formatCurrency(filteredNetPnl, true)}
            </span>
          </div>
        </div>
      </div>

      {/* EMPTY STATE */}
      {filteredTrades.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center">
          <ListOrdered className="w-8 h-8 text-slate-500 mx-auto mb-2.5" />
          <h3 className="text-base font-semibold text-slate-200">
            {trades.length === 0 ? 'No Trades Logged Yet' : 'No Matching Trades'}
          </h3>
          <p className="text-sm text-slate-400 mt-1 mb-5">
            {trades.length === 0
              ? 'Log your first execution to build your performance ledger.'
              : 'Try adjusting your outcome filter, setup tag, or search query.'}
          </p>
          {trades.length === 0 && (
            <button
              type="button"
              onClick={onGoToLog}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Log First Trade</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* DESKTOP TABLE */}
          <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium text-slate-400 bg-slate-950/60">
                    <th className="py-3 px-4">Date & Session</th>
                    {showAccountCol && <th className="py-3 px-4">Account</th>}
                    <th className="py-3 px-4">Symbol & Side</th>
                    <th className="py-3 px-4">Setup & Discipline</th>
                    <th className="py-3 px-4 text-right">Lots / Risk</th>
                    <th className="py-3 px-4">Outcome</th>
                    <th className="py-3 px-4 text-right">Net P&L / R</th>
                    <th className="py-3 px-4 text-center">Charts</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {filteredTrades.map((trade) => {
                    const acc = accountMap.get(trade.accountId);
                    const { date, time } = formatDateDisplay(trade.dateTime);
                    return (
                      <tr
                        key={trade.id}
                        className="hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono-tabular text-xs text-slate-200">{date}</div>
                          <div className="text-xs text-slate-400">
                            <span className="font-mono-tabular">{time}</span> · {trade.session}
                          </div>
                        </td>

                        {showAccountCol && (
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="text-xs font-medium text-slate-200">
                              {acc?.name || 'Unknown'}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {acc?.firm || ''} {acc ? `· ${acc.phase}` : ''}
                            </div>
                          </td>
                        )}

                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular font-semibold text-slate-100">
                              {trade.symbol}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                trade.direction === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {trade.direction}
                            </span>
                          </div>
                          {trade.entryPrice && (
                            <div className="text-[11px] font-mono-tabular text-slate-500">
                              Entry {trade.entryPrice}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <div className="text-xs font-medium text-slate-200">{trade.setupTag}</div>
                          <div
                            className={`text-[11px] ${
                              trade.mistakeTag === 'Followed Plan'
                                ? 'text-slate-400'
                                : 'text-amber-400'
                            }`}
                          >
                            {trade.mistakeTag}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="font-mono-tabular text-xs text-slate-200">
                            {trade.lotSize.toFixed(2)} lots
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-400">
                            {formatCurrency(trade.riskAmount)} ({trade.riskPct.toFixed(2)}%)
                          </div>
                        </td>

                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              trade.outcome === 'Win'
                                ? 'text-emerald-400'
                                : trade.outcome === 'Loss'
                                  ? 'text-rose-400'
                                  : trade.outcome === 'Open'
                                    ? 'text-amber-400'
                                    : 'text-slate-300'
                            }`}
                          >
                            {trade.outcome === 'Open' && <Clock className="w-3 h-3" />}
                            {trade.outcome}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div
                            className={`font-mono-tabular font-semibold text-sm ${
                              trade.outcome === 'Open'
                                ? 'text-slate-400'
                                : trade.netPnl > 0
                                  ? 'text-emerald-400'
                                  : trade.netPnl < 0
                                    ? 'text-rose-400'
                                    : 'text-slate-300'
                            }`}
                          >
                            {trade.outcome === 'Open'
                              ? 'Open'
                              : formatCurrency(trade.netPnl, true)}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-400">
                            {trade.outcome === 'Open' ? '—' : formatR(trade.rMultiple)}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {trade.screenshots.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => onOpenLightbox(trade, 0)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-medium transition-colors cursor-pointer"
                              title="Inspect trade screenshots & notes"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span className="font-mono-tabular">{trade.screenshots.length}</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-600">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditTrade(trade)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                              title={trade.outcome === 'Open' ? 'Close or edit open trade' : 'Edit trade'}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTrade(trade)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer"
                              title="Delete trade"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* MOBILE CARD LIST */}
          <div className="md:hidden space-y-3">
            {filteredTrades.map((trade) => {
              const acc = accountMap.get(trade.accountId);
              const { date, time } = formatDateDisplay(trade.dateTime);
              return (
                <div
                  key={trade.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular font-semibold text-base text-slate-100">
                          {trade.symbol}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            trade.direction === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {trade.direction}
                        </span>
                        <span className="text-xs text-slate-400">· {trade.outcome}</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {date} {time} · {trade.session}
                        {showAccountCol && acc ? ` · ${acc.name}` : ''}
                      </div>
                    </div>

                    <div className="text-right">
                      <div
                        className={`font-mono-tabular font-semibold text-base ${
                          trade.outcome === 'Open'
                            ? 'text-amber-400'
                            : trade.netPnl > 0
                              ? 'text-emerald-400'
                              : trade.netPnl < 0
                                ? 'text-rose-400'
                                : 'text-slate-300'
                        }`}
                      >
                        {trade.outcome === 'Open' ? 'Open' : formatCurrency(trade.netPnl, true)}
                      </div>
                      <div className="font-mono-tabular text-xs text-slate-400">
                        {trade.outcome === 'Open' ? `${trade.lotSize} lots` : formatR(trade.rMultiple)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 border-t border-slate-800/80 pt-2.5">
                    <span>{trade.setupTag}</span>
                    <span aria-hidden="true">·</span>
                    <span className={trade.mistakeTag === 'Followed Plan' ? 'text-slate-400' : 'text-amber-400'}>
                      {trade.mistakeTag}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Risk {formatCurrency(trade.riskAmount)}</span>
                  </div>

                  {trade.notes && (
                    <p className="text-xs text-slate-300 line-clamp-2">{trade.notes}</p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <div>
                      {trade.screenshots.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenLightbox(trade, 0)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 text-emerald-400 text-xs font-medium cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>View {trade.screenshots.length} Chart{trade.screenshots.length > 1 ? 's' : ''}</span>
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditTrade(trade)}
                        className="px-3 py-1.5 rounded-lg border border-slate-800 text-xs font-medium text-slate-200 cursor-pointer"
                      >
                        {trade.outcome === 'Open' ? 'Close / Edit' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTrade(trade)}
                        className="p-1.5 rounded-lg border border-slate-800 text-rose-400 cursor-pointer"
                        aria-label="Delete trade"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// TAB C: PERFORMANCE REVIEW (INTERVAL ANALYTICS)
// ============================================================================

interface AnalyticsState {
  totalTrades: number;
  closedCount: number;
  openCount: number;
  winsCount: number;
  lossesCount: number;
  breakEvenCount: number;
  grossProfit: number;
  grossLossAbs: number;
  netPnl: number;
  startingCapital: number;
  returnPct: number;
  winRate: number;
  profitFactorDisplay: string;
  avgR: number;
  expectancyDollar: number;
  equityPoints: { index: number; trade: TradeEntry; cumulativePnl: number }[];
  maxDrawdownDollar: number;
  maxIntervalDrawdownPct: number;
  currentDrawdownFromPeak: number;
  currentDrawdownPctOfBalance: number;
  maxAllowedDrawdownDollar: number;
  drawdownUsedPctOfLimit: number;
  todayPnl: number;
  maxAllowedDailyLossDollar: number;
  setupStats: { setup: string; trades: number; wins: number; netPnl: number; totalR: number; winRate: number; avgR: number }[];
  sessionStats: { session: TradingSession; trades: number; wins: number; winRate: number; netPnl: number }[];
  dayStats: { day: string; trades: number; wins: number; winRate: number; netPnl: number }[];
  bestSession: { session: TradingSession; trades: number; netPnl: number } | null;
  worstSession: { session: TradingSession; trades: number; netPnl: number } | null;
  bestDay: { day: string; trades: number; netPnl: number } | null;
  worstDay: { day: string; trades: number; netPnl: number } | null;
  disciplineStats: { tag: string; trades: number; netPnl: number; sharePct: number }[];
  errorImpactDollar: number;
  totalAccountNetPnl: number;
}

interface PerformanceReviewTabProps {
  analytics: AnalyticsState;
  interval: AnalyticsInterval;
  onIntervalChange: (val: AnalyticsInterval) => void;
  customStart: string;
  onCustomStartChange: (val: string) => void;
  customEnd: string;
  onCustomEndChange: (val: string) => void;
  intervalLabel: string;
  activeAccount: PropAccount | null;
  onGoToLog: () => void;
}

function PerformanceReviewTab({
  analytics,
  interval,
  onIntervalChange,
  customStart,
  onCustomStartChange,
  customEnd,
  onCustomEndChange,
  intervalLabel,
  activeAccount,
  onGoToLog,
}: PerformanceReviewTabProps) {
  const intervalButtons: { id: AnalyticsInterval; label: string }[] = [
    { id: 'this_week', label: 'This Week' },
    { id: 'this_month', label: 'This Month' },
    { id: 'last_30', label: 'Last 30 Days' },
    { id: 'all_time', label: 'All Time' },
    { id: 'custom', label: 'Custom Range' },
  ];

  const healthColor =
    analytics.drawdownUsedPctOfLimit >= 80
      ? 'bg-rose-500'
      : analytics.drawdownUsedPctOfLimit >= 50
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  return (
    <div className="space-y-6">
      {/* INTERVAL SELECTOR BAR */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 mr-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>Interval</span>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {intervalButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => onIntervalChange(btn.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  interval === btn.id
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {interval === 'custom' ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono-tabular text-slate-100"
            />
            <span className="text-slate-500">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 font-mono-tabular text-slate-100"
            />
          </div>
        ) : (
          <div className="text-xs text-slate-400 font-mono-tabular">
            {intervalLabel} · {analytics.closedCount} closed / {analytics.openCount} open
          </div>
        )}
      </div>

      {/* KPI SUMMARY CARDS (4-COLUMN INSTITUTIONAL GRID) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: NET P&L */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Net P&L ({intervalLabel})</span>
            {analytics.netPnl >= 0 ? (
              <ArrowUpRight className="w-4 h-4 text-emerald-400" />
            ) : (
              <ArrowDownRight className="w-4 h-4 text-rose-400" />
            )}
          </div>
          <div>
            <div
              className={`text-2xl font-semibold font-mono-tabular tracking-tight ${
                analytics.netPnl > 0
                  ? 'text-emerald-400'
                  : analytics.netPnl < 0
                    ? 'text-rose-400'
                    : 'text-slate-100'
              }`}
            >
              {formatCurrency(analytics.netPnl, true)}
            </div>
            <div className="text-xs text-slate-400 mt-1 font-mono-tabular">
              {analytics.returnPct >= 0 ? '+' : ''}
              {analytics.returnPct.toFixed(2)}% on {formatCurrency(analytics.startingCapital)}
            </div>
          </div>
        </div>

        {/* KPI 2: WIN RATE & PROFIT FACTOR */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Win Rate & Profit Factor</span>
            <span className="text-xs font-mono-tabular text-slate-400">
              {analytics.winsCount}W · {analytics.lossesCount}L · {analytics.breakEvenCount}BE
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-2xl font-semibold font-mono-tabular text-slate-100">
                {analytics.closedCount > 0 ? `${analytics.winRate.toFixed(1)}%` : '0.0%'}
              </div>
              <div className="text-xs text-slate-400 mt-1">Win Rate</div>
            </div>
            <div className="text-right">
              <div className="text-xl font-semibold font-mono-tabular text-slate-100">
                {analytics.profitFactorDisplay}
              </div>
              <div className="text-xs text-slate-400 mt-1">Profit Factor</div>
            </div>
          </div>
        </div>

        {/* KPI 3: AVG R-MULTIPLE & EXPECTANCY */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Avg R & Expectancy</span>
            <span className="text-xs font-mono-tabular text-slate-400">
              {analytics.closedCount} closed
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div
                className={`text-2xl font-semibold font-mono-tabular ${
                  analytics.avgR > 0
                    ? 'text-emerald-400'
                    : analytics.avgR < 0
                      ? 'text-rose-400'
                      : 'text-slate-100'
                }`}
              >
                {formatR(analytics.avgR)}
              </div>
              <div className="text-xs text-slate-400 mt-1">Average R</div>
            </div>
            <div className="text-right">
              <div
                className={`text-xl font-semibold font-mono-tabular ${
                  analytics.expectancyDollar > 0
                    ? 'text-emerald-400'
                    : analytics.expectancyDollar < 0
                      ? 'text-rose-400'
                      : 'text-slate-100'
                }`}
              >
                {formatCurrency(analytics.expectancyDollar, true)}
              </div>
              <div className="text-xs text-slate-400 mt-1">Per Trade</div>
            </div>
          </div>
        </div>

        {/* KPI 4: DRAWDOWN & ACCOUNT HEALTH */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              {activeAccount ? 'Account Drawdown Health' : 'Combined Drawdown Health'}
            </span>
            <ShieldAlert
              className={`w-4 h-4 ${
                analytics.drawdownUsedPctOfLimit >= 80
                  ? 'text-rose-400'
                  : analytics.drawdownUsedPctOfLimit >= 50
                    ? 'text-amber-400'
                    : 'text-emerald-400'
              }`}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-semibold font-mono-tabular text-slate-100">
                {formatCurrency(analytics.currentDrawdownFromPeak)}
              </span>
              <span className="text-xs font-mono-tabular text-slate-400">
                Limit {formatCurrency(analytics.maxAllowedDrawdownDollar)}
              </span>
            </div>

            <div className="w-full h-2 bg-slate-950 border border-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${healthColor}`}
                style={{ width: `${Math.max(2, analytics.drawdownUsedPctOfLimit)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400">
              <span>{analytics.drawdownUsedPctOfLimit.toFixed(1)}% of DD limit used</span>
              <span>
                Today {formatCurrency(analytics.todayPnl, true)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ZERO-TRADE ANALYTICS EMPTY STATE */}
      {analytics.closedCount === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center">
          <BarChart3 className="w-9 h-9 text-slate-500 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-200">
            No Closed Trades in {intervalLabel}
          </h3>
          <p className="text-sm text-slate-400 mt-1 mb-5">
            Switch the date interval above or log/close a trade to populate your equity curve and
            strategy breakdowns.
          </p>
          <button
            type="button"
            onClick={onGoToLog}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Log Trade</span>
          </button>
        </div>
      ) : (
        <>
          {/* EQUITY CURVE */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Cumulative Equity Curve
                </h2>
                <p className="text-xs text-slate-400">
                  Closed P&L progression across {analytics.closedCount} trades · Interval Max DD:{' '}
                  <span className="font-mono-tabular text-slate-300">
                    {formatCurrency(analytics.maxDrawdownDollar)} ({analytics.maxIntervalDrawdownPct.toFixed(2)}%)
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-mono-tabular">
                <span className="text-emerald-400">
                  Gross Profit {formatCurrency(analytics.grossProfit, true)}
                </span>
                <span className="text-rose-400">
                  Gross Loss {formatCurrency(-analytics.grossLossAbs)}
                </span>
              </div>
            </div>

            <EquityCurveChart points={analytics.equityPoints} />
          </div>

          {/* SETUP TAG & DISCIPLINE AUDIT */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* PERFORMANCE BY SETUP TAG */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-100">Performance by Setup Tag</h2>
                <span className="text-xs text-slate-400 font-mono-tabular">
                  {analytics.setupStats.length} strategies
                </span>
              </div>

              <div className="space-y-3.5">
                {analytics.setupStats.map((s) => {
                  const maxAbs = Math.max(
                    1,
                    ...analytics.setupStats.map((item) => Math.abs(item.netPnl))
                  );
                  const barWidth = Math.max(6, (Math.abs(s.netPnl) / maxAbs) * 100);
                  return (
                    <div key={s.setup} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-slate-200 truncate">{s.setup}</span>
                          <span className="font-mono-tabular text-xs text-slate-400">
                            {s.trades}t · {s.winRate.toFixed(0)}% WR · {formatR(s.avgR)}
                          </span>
                        </div>
                        <span
                          className={`font-mono-tabular font-semibold whitespace-nowrap ${
                            s.netPnl > 0
                              ? 'text-emerald-400'
                              : s.netPnl < 0
                                ? 'text-rose-400'
                                : 'text-slate-300'
                          }`}
                        >
                          {formatCurrency(s.netPnl, true)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            s.netPnl >= 0 ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* DISCIPLINE AUDIT */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-100">Discipline Audit</h2>
                <span
                  className={`text-xs font-mono-tabular font-medium ${
                    analytics.errorImpactDollar < 0 ? 'text-rose-400' : 'text-slate-400'
                  }`}
                >
                  Mistake Impact: {formatCurrency(analytics.errorImpactDollar, true)}
                </span>
              </div>

              <div className="space-y-3">
                {analytics.disciplineStats.map((d) => {
                  const isPlan = d.tag === 'Followed Plan';
                  return (
                    <div
                      key={d.tag}
                      className="flex items-center justify-between py-2 border-b border-slate-800/60 last:border-b-0 text-xs sm:text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-medium ${
                            isPlan ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {d.tag}
                        </span>
                        <span className="font-mono-tabular text-xs text-slate-400">
                          {d.trades} {d.trades === 1 ? 'trade' : 'trades'} ({d.sharePct.toFixed(0)}%)
                        </span>
                      </div>
                      <span
                        className={`font-mono-tabular font-semibold ${
                          d.netPnl > 0
                            ? 'text-emerald-400'
                            : d.netPnl < 0
                              ? 'text-rose-400'
                              : 'text-slate-300'
                        }`}
                      >
                        {formatCurrency(d.netPnl, true)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* SESSION & DAY OF WEEK BREAKDOWNS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* PERFORMANCE BY SESSION */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-100">Performance by Session</h2>
                <div className="flex items-center gap-3 text-xs">
                  {analytics.bestSession && (
                    <span className="text-emerald-400">
                      Best: {analytics.bestSession.session}
                    </span>
                  )}
                  {analytics.worstSession && analytics.worstSession.netPnl < 0 && (
                    <span className="text-rose-400">
                      Worst: {analytics.worstSession.session}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {analytics.sessionStats.map((s) => {
                  const isBest = analytics.bestSession?.session === s.session && s.netPnl > 0;
                  const isWorst = analytics.worstSession?.session === s.session && s.netPnl < 0;
                  return (
                    <div
                      key={s.session}
                      className={`p-3 rounded-lg bg-slate-950 border ${
                        isBest
                          ? 'border-emerald-500/40'
                          : isWorst
                            ? 'border-rose-500/40'
                            : 'border-slate-800'
                      }`}
                    >
                      <div className="text-xs font-medium text-slate-300">{s.session}</div>
                      <div
                        className={`text-sm font-semibold font-mono-tabular mt-1 ${
                          s.netPnl > 0
                            ? 'text-emerald-400'
                            : s.netPnl < 0
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {s.trades > 0 ? formatCurrency(s.netPnl, true) : '—'}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-500 mt-1">
                        {s.trades}t · {s.trades > 0 ? `${s.winRate.toFixed(0)}% WR` : 'No trades'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PERFORMANCE BY DAY OF WEEK */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <h2 className="text-base font-semibold text-slate-100">Performance by Day of Week</h2>
                <div className="flex items-center gap-3 text-xs">
                  {analytics.bestDay && (
                    <span className="text-emerald-400">Best: {analytics.bestDay.day}</span>
                  )}
                  {analytics.worstDay && analytics.worstDay.netPnl < 0 && (
                    <span className="text-rose-400">Worst: {analytics.worstDay.day}</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {analytics.dayStats.map((d) => {
                  const isBest = analytics.bestDay?.day === d.day && d.netPnl > 0;
                  const isWorst = analytics.worstDay?.day === d.day && d.netPnl < 0;
                  return (
                    <div
                      key={d.day}
                      className={`p-2 rounded-lg bg-slate-950 border text-center ${
                        isBest
                          ? 'border-emerald-500/40'
                          : isWorst
                            ? 'border-rose-500/40'
                            : 'border-slate-800'
                      }`}
                    >
                      <div className="text-[11px] font-medium text-slate-400">{d.day}</div>
                      <div
                        className={`text-xs font-semibold font-mono-tabular mt-1 truncate ${
                          d.netPnl > 0
                            ? 'text-emerald-400'
                            : d.netPnl < 0
                              ? 'text-rose-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {d.trades > 0
                          ? `${d.netPnl >= 0 ? '+' : '-'}$${Math.abs(Math.round(d.netPnl))}`
                          : '—'}
                      </div>
                      <div className="text-[10px] font-mono-tabular text-slate-500 mt-0.5">
                        {d.trades}t
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// RESPONSIVE INTERACTIVE SVG EQUITY CURVE
// ============================================================================

function EquityCurveChart({
  points,
}: {
  points: { index: number; trade: TradeEntry; cumulativePnl: number }[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    return [
      { index: 0, cumulativePnl: 0, trade: null as TradeEntry | null },
      ...points.map((p) => ({ ...p, trade: p.trade as TradeEntry | null })),
    ];
  }, [points]);

  const width = 900;
  const height = 240;
  const padLeft = 64;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = series.map((s) => s.cumulativePnl);
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(0, ...values);
  const span = Math.max(100, rawMax - rawMin);
  const yMin = rawMin - span * 0.12;
  const yMax = rawMax + span * 0.12;
  const ySpan = Math.max(1, yMax - yMin);

  const getX = (i: number) =>
    series.length <= 1 ? padLeft : padLeft + (i / (series.length - 1)) * plotW;
  const getY = (val: number) => padTop + ((yMax - val) / ySpan) * plotH;

  const linePath = series
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(pt.cumulativePnl).toFixed(1)}`)
    .join(' ');

  const zeroY = getY(0);
  const areaPath = `${linePath} L ${getX(series.length - 1).toFixed(1)} ${zeroY.toFixed(1)} L ${getX(0).toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const lastVal = series[series.length - 1]?.cumulativePnl ?? 0;
  const isPositive = lastVal >= 0;

  const yTicks = [yMax, (yMax + yMin) / 2, 0, yMin].filter(
    (v, idx, arr) => arr.findIndex((other) => Math.abs(other - v) < ySpan * 0.08) === idx
  );

  const hovered = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      {/* Hover Readout Bar */}
      <div className="h-6 mb-1 flex items-center justify-between text-xs font-mono-tabular">
        {hovered && hovered.trade ? (
          <div className="flex flex-wrap items-center gap-2 text-slate-200">
            <span className="text-slate-400">Trade #{hovered.index}</span>
            <span>·</span>
            <span className="font-semibold">{hovered.trade.symbol}</span>
            <span className={hovered.trade.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {formatCurrency(hovered.trade.netPnl, true)} ({formatR(hovered.trade.rMultiple)})
            </span>
            <span>·</span>
            <span className="text-slate-100">
              Equity: {formatCurrency(hovered.cumulativePnl, true)}
            </span>
          </div>
        ) : (
          <div className="text-slate-500">
            Hover points to inspect individual executions
          </div>
        )}
        <div className={`font-semibold ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
          Ending: {formatCurrency(lastVal, true)}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-52 sm:h-60 overflow-visible select-none"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="equityGradPos" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="equityGradNeg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.0" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.28" />
          </linearGradient>
        </defs>

        {/* Horizontal Grid Lines & Y-Axis Labels */}
        {yTicks.map((tick, idx) => {
          const y = getY(tick);
          const isZero = Math.abs(tick) < 0.01;
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={isZero ? '#475569' : '#1e293b'}
                strokeDasharray={isZero ? '4 4' : undefined}
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[11px] font-mono-tabular"
              >
                {tick >= 0 ? `$${Math.round(tick)}` : `-$${Math.abs(Math.round(tick))}`}
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        <path
          d={areaPath}
          fill={isPositive ? 'url(#equityGradPos)' : 'url(#equityGradNeg)'}
        />

        {/* Equity Line */}
        <path
          d={linePath}
          fill="none"
          stroke={isPositive ? '#10b981' : '#f43f5e'}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Interactive Data Points */}
        {series.map((pt, i) => {
          const cx = getX(i);
          const cy = getY(pt.cumulativePnl);
          const isHov = hoveredIdx === i;
          return (
            <g key={i}>
              {isHov && (
                <line
                  x1={cx}
                  x2={cx}
                  y1={padTop}
                  y2={height - padBottom}
                  stroke="#334155"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isHov ? 5 : 3}
                fill={
                  i === 0
                    ? '#64748b'
                    : pt.cumulativePnl >= 0
                      ? '#10b981'
                      : '#f43f5e'
                }
                stroke="#020617"
                strokeWidth="1.5"
              />
              <circle
                cx={cx}
                cy={cy}
                r={14}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ============================================================================
// ACCOUNT MANAGER / ADD / EDIT MODAL
// ============================================================================

interface AccountModalProps {
  accounts: PropAccount[];
  editingAccount: PropAccount | null;
  onClose: () => void;
  onSave: (data: Omit<PropAccount, 'id' | 'createdAt'>) => void;
  onSelectEdit: (acc: PropAccount | null) => void;
  onRequestDelete: (acc: PropAccount) => void;
}

function AccountModal({
  accounts,
  editingAccount,
  onClose,
  onSave,
  onSelectEdit,
  onRequestDelete,
}: AccountModalProps) {
  const [name, setName] = useState(editingAccount?.name || '');
  const [firm, setFirm] = useState(editingAccount?.firm || 'Goat Funded Trader');
  const [phase, setPhase] = useState<AccountPhase>(editingAccount?.phase || 'Evaluation');
  const [startingBalance, setStartingBalance] = useState(
    editingAccount ? String(editingAccount.startingBalance) : '10000'
  );
  const [maxDailyLossPct, setMaxDailyLossPct] = useState(
    editingAccount ? String(editingAccount.maxDailyLossPct) : '4'
  );
  const [maxOverallDrawdownPct, setMaxOverallDrawdownPct] = useState(
    editingAccount ? String(editingAccount.maxOverallDrawdownPct) : '6'
  );
  const [error, setError] = useState('');

  useEffect(() => {
    setName(editingAccount?.name || '');
    setFirm(editingAccount?.firm || 'Goat Funded Trader');
    setPhase(editingAccount?.phase || 'Evaluation');
    setStartingBalance(editingAccount ? String(editingAccount.startingBalance) : '10000');
    setMaxDailyLossPct(editingAccount ? String(editingAccount.maxDailyLossPct) : '4');
    setMaxOverallDrawdownPct(editingAccount ? String(editingAccount.maxOverallDrawdownPct) : '6');
    setError('');
  }, [editingAccount]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const bal = parseFloat(startingBalance);
    const daily = parseFloat(maxDailyLossPct);
    const overall = parseFloat(maxOverallDrawdownPct);

    if (!name.trim() || !firm.trim()) {
      setError('Account Name and Prop Firm Name are required.');
      return;
    }
    if (!Number.isFinite(bal) || bal <= 0) {
      setError('Starting balance must be greater than 0.');
      return;
    }
    onSave({
      name: name.trim(),
      firm: firm.trim(),
      phase,
      startingBalance: bal,
      maxDailyLossPct: Number.isFinite(daily) && daily > 0 ? daily : 5,
      maxOverallDrawdownPct: Number.isFinite(overall) && overall > 0 ? overall : 10,
    });
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">
            {editingAccount ? `Edit "${editingAccount.name}"` : 'Add Prop Firm Account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Account Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. GFT Phase 1 $10k"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Prop Firm Name
              </label>
              <input
                type="text"
                list="prop-firm-presets"
                value={firm}
                onChange={(e) => setFirm(e.target.value)}
                placeholder="e.g. Goat Funded Trader, FTMO"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
              />
              <datalist id="prop-firm-presets">
                <option value="Goat Funded Trader" />
                <option value="FundingPips" />
                <option value="FTMO" />
                <option value="The5ers" />
                <option value="Alpha Capital Group" />
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Account Phase
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                {(['Evaluation', 'Funded'] as AccountPhase[]).map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => setPhase(ph)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      phase === ph ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ph}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Starting Balance ($)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={startingBalance}
                onChange={(e) => setStartingBalance(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Max Daily Loss Limit (%)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={maxDailyLossPct}
                onChange={(e) => setMaxDailyLossPct(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Max Overall Drawdown (%)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={maxOverallDrawdownPct}
                onChange={(e) => setMaxOverallDrawdownPct(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            {editingAccount && (
              <button
                type="button"
                onClick={() => onSelectEdit(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-800 text-xs sm:text-sm text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                New Account Instead
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              {editingAccount ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>

        {/* EXISTING ACCOUNTS LIST */}
        {accounts.length > 0 && (
          <div className="px-5 pb-5 pt-3 border-t border-slate-800 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-400">
              Configured Accounts ({accounts.length})
            </h3>
            <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-slate-950">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-200 truncate">
                      {acc.name}{' '}
                      <span className="text-xs text-slate-400 font-normal">
                        · {acc.firm} · {acc.phase}
                      </span>
                    </div>
                    <div className="font-mono-tabular text-xs text-slate-400">
                      {formatCurrency(acc.startingBalance)} · Daily {acc.maxDailyLossPct}% · Max DD{' '}
                      {acc.maxOverallDrawdownPct}%
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectEdit(acc)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                      title="Edit account"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(acc)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                      title="Delete account"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// EDIT / CLOSE TRADE MODAL (WITH SCREENSHOT PASTE & UPLOAD)
// ============================================================================

interface EditTradeModalProps {
  trade: TradeEntry;
  accounts: PropAccount[];
  onClose: () => void;
  onSave: (updated: TradeEntry) => void;
  onToast: (type: ToastMessage['type'], text: string) => void;
}

function EditTradeModal({ trade, accounts, onClose, onSave, onToast }: EditTradeModalProps) {
  const [accountId, setAccountId] = useState(trade.accountId);
  const [dateTime, setDateTime] = useState(trade.dateTime);
  const [session, setSession] = useState<TradingSession>(trade.session);
  const [symbol, setSymbol] = useState(trade.symbol);
  const [direction, setDirection] = useState<TradeDirection>(trade.direction);
  const [lotSize, setLotSize] = useState(String(trade.lotSize));
  const [riskAmount, setRiskAmount] = useState(String(trade.riskAmount));
  const [riskPct, setRiskPct] = useState(String(trade.riskPct));
  const [entryPrice, setEntryPrice] = useState(trade.entryPrice);
  const [stopLoss, setStopLoss] = useState(trade.stopLoss);
  const [takeProfit, setTakeProfit] = useState(trade.takeProfit);
  const [setupTag, setSetupTag] = useState(trade.setupTag);
  const [outcome, setOutcome] = useState<TradeOutcome>(trade.outcome);
  const [netPnlInput, setNetPnlInput] = useState(String(trade.netPnl));
  const [mistakeTag, setMistakeTag] = useState(trade.mistakeTag);
  const [notes, setNotes] = useState(trade.notes);
  const [screenshots, setScreenshots] = useState<TradeScreenshot[]>(trade.screenshots);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const processBlobs = useCallback(
    async (blobs: Blob[]) => {
      if (screenshots.length >= 2) {
        onToast('info', 'Maximum 2 screenshots per trade.');
        return;
      }
      const remaining = 2 - screenshots.length;
      const slice = blobs.slice(0, remaining);
      try {
        const added: TradeScreenshot[] = [];
        for (let i = 0; i < slice.length; i++) {
          if (!slice[i].type.startsWith('image/')) continue;
          const compressed = await compressImageToJpeg(slice[i]);
          const hasEntry =
            screenshots.some((s) => s.label === 'Entry') || added.some((s) => s.label === 'Entry');
          added.push({
            id: `img_edit_${Date.now()}_${i}`,
            label: hasEntry ? 'Exit' : 'Entry',
            dataUrl: compressed.dataUrl,
            sizeBytes: compressed.sizeBytes,
          });
        }
        if (added.length > 0) {
          setScreenshots((prev) => [...prev, ...added].slice(0, 2));
        }
      } catch {
        onToast('error', 'Failed to compress image.');
      }
    },
    [screenshots, onToast]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const blobs: Blob[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const b = items[i].getAsFile();
          if (b) blobs.push(b);
        }
      }
      if (blobs.length > 0) {
        e.preventDefault();
        processBlobs(blobs);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [processBlobs]);

  const normalizedNetPnl = useMemo(() => {
    if (outcome === 'Break-Even' || outcome === 'Open') return 0;
    const n = parseFloat(netPnlInput);
    if (!Number.isFinite(n)) return 0;
    return outcome === 'Loss' ? -Math.abs(n) : Math.abs(n);
  }, [outcome, netPnlInput]);

  const numericRisk = Math.max(0, parseFloat(riskAmount) || 0);
  const rMultiple = calcRMultiple(normalizedNetPnl, numericRisk, outcome);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...trade,
      accountId,
      dateTime,
      session,
      symbol: symbol.trim().toUpperCase() || trade.symbol,
      direction,
      lotSize: Math.max(0, parseFloat(lotSize) || 0),
      riskAmount: numericRisk,
      riskPct: Math.max(0, parseFloat(riskPct) || 0),
      entryPrice: entryPrice.trim(),
      stopLoss: stopLoss.trim(),
      takeProfit: takeProfit.trim(),
      setupTag: setupTag.trim() || 'Liquidity Sweep',
      outcome,
      netPnl: normalizedNetPnl,
      rMultiple,
      mistakeTag,
      notes: notes.trim(),
      screenshots,
    });
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">
            {trade.outcome === 'Open' ? `Close / Edit ${trade.symbol}` : `Edit ${trade.symbol} Trade`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Account</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Date & Time</label>
              <input
                type="datetime-local"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Symbol</label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular uppercase text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Direction</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as TradeDirection)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Session</label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value as TradingSession)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                {SESSIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Lot Size</label>
              <input
                type="number"
                step="any"
                min="0"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Outcome</label>
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as TradeOutcome)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                <option value="Win">Win</option>
                <option value="Loss">Loss</option>
                <option value="Break-Even">Break-Even</option>
                <option value="Open">Open</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Net P&L ($)</label>
              <input
                type="number"
                step="any"
                disabled={outcome === 'Break-Even' || outcome === 'Open'}
                value={outcome === 'Break-Even' || outcome === 'Open' ? '0' : netPnlInput}
                onChange={(e) => setNetPnlInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono-tabular text-slate-100 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Risk ($) / R</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={riskAmount}
                  onChange={(e) => {
                    setRiskAmount(e.target.value);
                    const acc = accounts.find((a) => a.id === accountId);
                    const amt = parseFloat(e.target.value);
                    if (acc && acc.startingBalance > 0 && Number.isFinite(amt)) {
                      setRiskPct(((amt / acc.startingBalance) * 100).toFixed(2));
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-sm font-mono-tabular text-slate-100"
                />
                <span className="text-xs font-mono-tabular text-slate-300 whitespace-nowrap">
                  {formatR(rMultiple)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Entry</label>
              <input
                type="text"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Stop Loss</label>
              <input
                type="text"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Take Profit</label>
              <input
                type="text"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-mono-tabular text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Setup Tag</label>
              <input
                type="text"
                list="edit-setup-presets"
                value={setupTag}
                onChange={(e) => setSetupTag(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
              />
              <datalist id="edit-setup-presets">
                {SETUP_PRESETS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Discipline Tag</label>
              <select
                value={mistakeTag}
                onChange={(e) => setMistakeTag(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
              >
                {MISTAKE_TAGS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100"
            />
          </div>

          {/* Screenshots in Edit Modal */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Screenshots ({screenshots.length}/2) · Ctrl+V supported
              </span>
              {screenshots.length < 2 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Attach Image</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    processBlobs(Array.from(e.target.files));
                    e.target.value = '';
                  }
                }}
              />
            </div>

            {screenshots.length > 0 && (
              <div className="grid grid-cols-2 gap-3">
                {screenshots.map((s) => (
                  <div
                    key={s.id}
                    className="relative bg-slate-950 border border-slate-800 rounded-lg overflow-hidden"
                  >
                    <img src={s.dataUrl} alt={s.label} className="w-full h-24 object-cover" />
                    <div className="px-2 py-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{s.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setScreenshots((prev) => prev.filter((item) => item.id !== s.id))
                        }
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-800 text-sm text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
            >
              Save Trade
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// SCREENSHOT LIGHTBOX MODAL
// ============================================================================

function ScreenshotLightbox({
  trade,
  account,
  initialIndex,
  onClose,
}: {
  trade: TradeEntry;
  account?: PropAccount;
  initialIndex: number;
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(initialIndex);
  const current = trade.screenshots[idx] || trade.screenshots[0];
  const { date, time } = formatDateDisplay(trade.dateTime);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!current) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-5xl max-h-[92vh] flex flex-col lg:flex-row overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Image Canvas */}
        <div className="flex-1 bg-slate-950 flex flex-col justify-between p-4 min-h-[300px]">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              {trade.screenshots.map((shot, i) => (
                <button
                  key={shot.id}
                  type="button"
                  onClick={() => setIdx(i)}
                  className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    idx === i ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {shot.label} Chart
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-900 cursor-pointer"
              aria-label="Close lightbox"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center overflow-auto">
            <img
              src={current.dataUrl}
              alt={`${trade.symbol} ${current.label} screenshot`}
              className="max-w-full max-h-[68vh] object-contain rounded-lg"
            />
          </div>
        </div>

        {/* Trade Review Sidebar */}
        <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-slate-800 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-tabular text-lg font-semibold text-slate-100">
                    {trade.symbol}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      trade.direction === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {trade.direction}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {date} {time} · {trade.session}
                </div>
                {account && (
                  <div className="text-xs text-slate-400 mt-0.5">{account.name}</div>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="hidden lg:block p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                aria-label="Close lightbox"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-800 text-xs">
              <div>
                <div className="text-slate-400">Net P&L</div>
                <div
                  className={`font-mono-tabular text-sm font-semibold mt-0.5 ${
                    trade.netPnl > 0
                      ? 'text-emerald-400'
                      : trade.netPnl < 0
                        ? 'text-rose-400'
                        : 'text-slate-200'
                  }`}
                >
                  {trade.outcome === 'Open' ? 'Open' : formatCurrency(trade.netPnl, true)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">R-Multiple</div>
                <div className="font-mono-tabular text-sm font-semibold text-slate-200 mt-0.5">
                  {trade.outcome === 'Open' ? '—' : formatR(trade.rMultiple)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Setup</div>
                <div className="text-slate-200 font-medium mt-0.5">{trade.setupTag}</div>
              </div>
              <div>
                <div className="text-slate-400">Discipline</div>
                <div
                  className={`font-medium mt-0.5 ${
                    trade.mistakeTag === 'Followed Plan' ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {trade.mistakeTag}
                </div>
              </div>
            </div>

            {(trade.entryPrice || trade.stopLoss || trade.takeProfit) && (
              <div className="pt-3 border-t border-slate-800 text-xs font-mono-tabular text-slate-300 space-y-1">
                {trade.entryPrice && <div>Entry: {trade.entryPrice}</div>}
                {trade.stopLoss && <div>Stop Loss: {trade.stopLoss}</div>}
                {trade.takeProfit && <div>Take Profit: {trade.takeProfit}</div>}
              </div>
            )}

            <div className="pt-3 border-t border-slate-800">
              <div className="text-xs font-medium text-slate-400 mb-1.5">Trade Notes</div>
              <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                {trade.notes || 'No execution notes recorded.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// EXPORT & BACKUP CENTER MODAL
// ============================================================================

interface ExportBackupModalProps {
  scopeName: string;
  intervalLabel: string;
  scopedTradeCount: number;
  storageBytes: number;
  hasSampleData: boolean;
  includeScreenshotsInPdf: boolean;
  onToggleScreenshotsInPdf: (val: boolean) => void;
  onExportCsv: () => void;
  onPrintPdf: () => void;
  onPreviewPdf: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onRequestClearSample: () => void;
  onClose: () => void;
}

function ExportBackupModal({
  scopeName,
  intervalLabel,
  scopedTradeCount,
  storageBytes,
  hasSampleData,
  includeScreenshotsInPdf,
  onToggleScreenshotsInPdf,
  onExportCsv,
  onPrintPdf,
  onPreviewPdf,
  onExportJson,
  onImportJson,
  onRequestClearSample,
  onClose,
}: ExportBackupModalProps) {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const usedPct = Math.min(100, (storageBytes / QUOTA_BYTES) * 100);

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">Export & Backup Center</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {scopeName} · {intervalLabel} ({scopedTradeCount} trades)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* 1. EXPORT TO SHEET (CSV) */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Export to Sheet (CSV)</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Clean Excel & Google Sheets compatible ledger excluding raw image strings.
              </p>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Download CSV
            </button>
          </div>

          {/* 2. EXPORT PDF PERFORMANCE REPORT */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>PDF Performance Report</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Clean white-paper report with KPI summary, setup/session tables, and ledger.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeScreenshotsInPdf}
                onChange={(e) => onToggleScreenshotsInPdf(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
              />
              <span>Include trade screenshots & review notes in PDF</span>
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onPrintPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print / Save PDF</span>
              </button>
              <button
                type="button"
                onClick={onPreviewPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Report</span>
              </button>
            </div>
          </div>

          {/* 3. FULL BACKUP (JSON EXPORT / IMPORT) */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Database className="w-4 h-4 text-slate-300" />
                <span>Full Database Backup (JSON)</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Saves and restores all prop accounts, trades, and compressed screenshots.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON Backup</span>
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-800 hover:bg-slate-800 text-slate-200 text-xs font-medium cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore JSON Backup</span>
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportJson(file);
                    e.target.value = '';
                  }
                }}
              />
            </div>
          </div>

          {/* 4. LOCALSTORAGE QUOTA METER & SAMPLE DATA */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-medium">Browser Local Storage Used</span>
              <span className="font-mono-tabular text-slate-300">
                {formatBytes(storageBytes)} / 5.00 MB ({usedPct.toFixed(1)}%)
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-950 border border-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${
                  usedPct >= 85 ? 'bg-rose-500' : usedPct >= 60 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.max(2, usedPct)}%` }}
              />
            </div>

            {hasSampleData && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-400">
                  Pre-populated sample accounts & trades active
                </span>
                <button
                  type="button"
                  onClick={onRequestClearSample}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  Clear Sample Data
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PRINTABLE LIGHT-MODE PDF REPORT
// ============================================================================

interface ReportProps {
  activeAccount: PropAccount | null;
  accounts: PropAccount[];
  accountMap: Map<string, PropAccount>;
  intervalLabel: string;
  analytics: AnalyticsState;
  trades: TradeEntry[];
  includeScreenshots: boolean;
}

function PrintablePdfReport(props: ReportProps) {
  return (
    <div className="hidden print-only bg-white text-slate-900">
      <ReportDocumentBody {...props} />
    </div>
  );
}

function ReportDocumentBody({
  activeAccount,
  accounts,
  accountMap,
  intervalLabel,
  analytics,
  trades,
  includeScreenshots,
}: ReportProps) {
  const exportDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const tradesWithNotesOrCharts = trades.filter(
    (t) => t.screenshots.length > 0 || t.notes.trim().length > 0
  );

  return (
    <div className="space-y-6 text-slate-900">
      {/* REPORT HEADER */}
      <div className="border-b-2 border-slate-900 pb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            PropFirm Trade Journal · Performance Report
          </div>
          <h1 className="text-2xl font-bold text-slate-950 mt-1">
            {activeAccount ? activeAccount.name : 'All Accounts (Combined)'}
          </h1>
          <div className="text-sm text-slate-600 mt-1">
            {activeAccount
              ? `${activeAccount.firm} · ${activeAccount.phase} · Starting Balance ${formatCurrency(activeAccount.startingBalance)}`
              : `${accounts.length} Active Accounts · Combined Capital ${formatCurrency(analytics.startingCapital)}`}
          </div>
        </div>
        <div className="text-right text-xs text-slate-600 font-mono-tabular">
          <div>Interval: {intervalLabel}</div>
          <div>Exported: {exportDate}</div>
        </div>
      </div>

      {/* KPI SUMMARY GRID */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print-break-inside-avoid">
        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[11px] font-semibold uppercase text-slate-500">Net P&L</div>
          <div
            className={`text-lg font-bold font-mono-tabular mt-1 ${
              analytics.netPnl >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatCurrency(analytics.netPnl, true)}
          </div>
          <div className="text-xs text-slate-600 font-mono-tabular">
            {analytics.returnPct >= 0 ? '+' : ''}
            {analytics.returnPct.toFixed(2)}% Return
          </div>
        </div>

        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[11px] font-semibold uppercase text-slate-500">
            Win Rate & PF
          </div>
          <div className="text-lg font-bold font-mono-tabular text-slate-900 mt-1">
            {analytics.winRate.toFixed(1)}% · PF {analytics.profitFactorDisplay}
          </div>
          <div className="text-xs text-slate-600 font-mono-tabular">
            {analytics.winsCount}W / {analytics.lossesCount}L / {analytics.breakEvenCount}BE
          </div>
        </div>

        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[11px] font-semibold uppercase text-slate-500">
            Avg R & Expectancy
          </div>
          <div className="text-lg font-bold font-mono-tabular text-slate-900 mt-1">
            {formatR(analytics.avgR)}
          </div>
          <div className="text-xs text-slate-600 font-mono-tabular">
            {formatCurrency(analytics.expectancyDollar, true)} / trade
          </div>
        </div>

        <div className="border border-slate-300 rounded-lg p-3">
          <div className="text-[11px] font-semibold uppercase text-slate-500">
            Max Drawdown Status
          </div>
          <div className="text-lg font-bold font-mono-tabular text-slate-900 mt-1">
            {formatCurrency(analytics.currentDrawdownFromPeak)}
          </div>
          <div className="text-xs text-slate-600 font-mono-tabular">
            {analytics.drawdownUsedPctOfLimit.toFixed(1)}% of{' '}
            {formatCurrency(analytics.maxAllowedDrawdownDollar)} limit
          </div>
        </div>
      </div>

      {/* SETUP & SESSION BREAKDOWN TABLES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 print-break-inside-avoid">
        <div>
          <h2 className="text-sm font-bold text-slate-900 mb-2">Setup Breakdown</h2>
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                <th className="text-left py-1.5 px-2">Setup</th>
                <th className="text-right py-1.5 px-2">Trades</th>
                <th className="text-right py-1.5 px-2">Win %</th>
                <th className="text-right py-1.5 px-2">Net P&L</th>
              </tr>
            </thead>
            <tbody>
              {analytics.setupStats.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-2 px-2 text-center text-slate-500">
                    No closed trades
                  </td>
                </tr>
              ) : (
                analytics.setupStats.map((s) => (
                  <tr key={s.setup} className="border-b border-slate-200">
                    <td className="py-1.5 px-2 font-medium">{s.setup}</td>
                    <td className="py-1.5 px-2 text-right font-mono-tabular">{s.trades}</td>
                    <td className="py-1.5 px-2 text-right font-mono-tabular">
                      {s.winRate.toFixed(0)}%
                    </td>
                    <td
                      className={`py-1.5 px-2 text-right font-mono-tabular font-semibold ${
                        s.netPnl >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatCurrency(s.netPnl, true)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div>
          <h2 className="text-sm font-bold text-slate-900 mb-2">Session Breakdown</h2>
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
                <th className="text-left py-1.5 px-2">Session</th>
                <th className="text-right py-1.5 px-2">Trades</th>
                <th className="text-right py-1.5 px-2">Win %</th>
                <th className="text-right py-1.5 px-2">Net P&L</th>
              </tr>
            </thead>
            <tbody>
              {analytics.sessionStats.map((s) => (
                <tr key={s.session} className="border-b border-slate-200">
                  <td className="py-1.5 px-2 font-medium">{s.session}</td>
                  <td className="py-1.5 px-2 text-right font-mono-tabular">{s.trades}</td>
                  <td className="py-1.5 px-2 text-right font-mono-tabular">
                    {s.trades > 0 ? `${s.winRate.toFixed(0)}%` : '—'}
                  </td>
                  <td
                    className={`py-1.5 px-2 text-right font-mono-tabular font-semibold ${
                      s.netPnl > 0
                        ? 'text-emerald-700'
                        : s.netPnl < 0
                          ? 'text-rose-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {s.trades > 0 ? formatCurrency(s.netPnl, true) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* FULL TRADE LEDGER TABLE */}
      <div>
        <h2 className="text-sm font-bold text-slate-900 mb-2">
          Trade Ledger ({trades.length} Executions)
        </h2>
        <table className="w-full text-[11px] border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100 text-slate-700 border-b border-slate-300">
              <th className="text-left py-1.5 px-2">Date</th>
              <th className="text-left py-1.5 px-2">Account</th>
              <th className="text-left py-1.5 px-2">Symbol</th>
              <th className="text-left py-1.5 px-2">Side</th>
              <th className="text-left py-1.5 px-2">Session</th>
              <th className="text-left py-1.5 px-2">Setup</th>
              <th className="text-right py-1.5 px-2">Risk</th>
              <th className="text-left py-1.5 px-2">Outcome</th>
              <th className="text-right py-1.5 px-2">Net P&L</th>
              <th className="text-right py-1.5 px-2">R</th>
            </tr>
          </thead>
          <tbody>
            {trades.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-3 px-2 text-center text-slate-500">
                  No trades in selected interval.
                </td>
              </tr>
            ) : (
              trades.map((t) => {
                const acc = accountMap.get(t.accountId);
                return (
                  <tr key={t.id} className="border-b border-slate-200">
                    <td className="py-1.5 px-2 font-mono-tabular whitespace-nowrap">
                      {t.dateTime.replace('T', ' ')}
                    </td>
                    <td className="py-1.5 px-2">{acc?.name || '—'}</td>
                    <td className="py-1.5 px-2 font-mono-tabular font-semibold">{t.symbol}</td>
                    <td className="py-1.5 px-2 font-semibold">{t.direction}</td>
                    <td className="py-1.5 px-2">{t.session}</td>
                    <td className="py-1.5 px-2">{t.setupTag}</td>
                    <td className="py-1.5 px-2 text-right font-mono-tabular">
                      {formatCurrency(t.riskAmount)}
                    </td>
                    <td className="py-1.5 px-2">{t.outcome}</td>
                    <td
                      className={`py-1.5 px-2 text-right font-mono-tabular font-semibold ${
                        t.netPnl > 0
                          ? 'text-emerald-700'
                          : t.netPnl < 0
                            ? 'text-rose-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {t.outcome === 'Open' ? 'Open' : formatCurrency(t.netPnl, true)}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono-tabular">
                      {t.outcome === 'Open' ? '—' : formatR(t.rMultiple)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* OPTIONAL SCREENSHOTS & NOTES APPENDIX */}
      {includeScreenshots && tradesWithNotesOrCharts.length > 0 && (
        <div className="print-page-break pt-4 space-y-4">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-300 pb-2">
            Trade Review Appendix (Notes & Chart Screenshots)
          </h2>
          <div className="space-y-4">
            {tradesWithNotesOrCharts.map((t) => (
              <div
                key={t.id}
                className="border border-slate-300 rounded-lg p-3.5 space-y-2.5 print-break-inside-avoid"
              >
                <div className="flex items-center justify-between text-xs border-b border-slate-200 pb-1.5">
                  <div className="font-semibold text-slate-900">
                    {t.symbol} ({t.direction}) · {t.dateTime.replace('T', ' ')} · {t.setupTag}
                  </div>
                  <div className="font-mono-tabular font-semibold">
                    {t.outcome === 'Open'
                      ? 'Open'
                      : `${formatCurrency(t.netPnl, true)} (${formatR(t.rMultiple)})`}
                  </div>
                </div>
                {t.notes && <p className="text-xs text-slate-700 leading-relaxed">{t.notes}</p>}
                {t.screenshots.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {t.screenshots.map((shot) => (
                      <div key={shot.id} className="border border-slate-200 rounded p-1.5">
                        <div className="text-[10px] font-semibold text-slate-500 mb-1">
                          {shot.label} Chart
                        </div>
                        <img
                          src={shot.dataUrl}
                          alt={`${t.symbol} ${shot.label}`}
                          className="w-full max-h-56 object-contain rounded"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// REUSABLE CONFIRMATION MODAL
// ============================================================================

function ConfirmModal({
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="no-print fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-semibold text-slate-100">{title}</h3>
            <p className="text-sm text-slate-400 mt-1">{description}</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-lg border border-slate-800 text-xs sm:text-sm font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
