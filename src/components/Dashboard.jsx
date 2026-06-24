import React, { useState, useEffect, useMemo } from 'react';
import * as Icons from './Icons';
import { fetchData, saveData } from '../services/gasService';

const CACHE_KEY = 'money_radar_cache_v3';
const DEFAULT_GAS_URL = '';
const COLORS = {
    blue: '#4285F4', red: '#EA4335', yellow: '#FBBC05', green: '#34A853',
    palette: ['#4285F4', '#EA4335', '#FBBC05', '#34A853', '#8AB4F8', '#F28B82', '#FDD663', '#81C995', '#F06292', '#BA68C8']
};

const MOCK_DATA = {
    stocks: [
        { _ui_id: 'a1', id: '2330', name: '台積電', type: '半導體', account: '口袋', shares: 1000, price: 580, yesterdayPrice: 575 },
        { _ui_id: 'a2', id: '0050', name: '元大台灣50', type: 'ETF', account: '土銀', shares: 2000, price: 135, yesterdayPrice: 136 },
    ],
    cash: { landBank: 48279, pocket: 453 },
    lastHistory: { totalAssets: 1000000 }
};

const generateId = () => Math.random().toString(36).substr(2, 9);

export default function Dashboard() {
    const [showPercentMode, setShowPercentMode] = useState(false);
    const toggleDisplayMode = () => setShowPercentMode(!showPercentMode);

    const [apiUrl, setApiUrl] = useState(() => DEFAULT_GAS_URL || localStorage.getItem('asset_api_url') || '');
    
    const [stocks, setStocks] = useState(() => {
        const cached = localStorage.getItem(CACHE_KEY);
        return cached ? JSON.parse(cached).stocks : MOCK_DATA.stocks;
    });
    const [cash, setCash] = useState(() => {
        const cached = localStorage.getItem(CACHE_KEY);
        return cached ? JSON.parse(cached).cash : MOCK_DATA.cash;
    });
    const [prevDayTotalAssets, setPrevDayTotalAssets] = useState(() => {
        const cached = localStorage.getItem(CACHE_KEY);
        return cached ? JSON.parse(cached).prevDayTotalAssets : MOCK_DATA.lastHistory.totalAssets;
    });
    const [momData, setMomData] = useState(() => {
        const cached = localStorage.getItem(CACHE_KEY);
        return cached && JSON.parse(cached).momData ? JSON.parse(cached).momData : null;
    });
    const [qoqData, setQoqData] = useState(() => {
        const cached = localStorage.getItem(CACHE_KEY);
        return cached && JSON.parse(cached).qoqData ? JSON.parse(cached).qoqData : null;
    });

    const [useMock, setUseMock] = useState(() => !apiUrl);
    const [isLoading, setIsLoading] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [distTab, setDistTab] = useState('type'); 
    
    const [isEditing, setIsEditing] = useState(false);
    const [settlement, setSettlement] = useState({ landBank: 0, pocket: 0 }); 
    const [deleteConfirm, setDeleteConfirm] = useState({ show: false, targetId: null }); 
    const [sortConfig, setSortConfig] = useState({ key: 'marketValue', direction: 'desc' });

    useEffect(() => {
        if (apiUrl && apiUrl.startsWith('http')) {
            setUseMock(false);
            fetchData(apiUrl, setStocks, setCash, setPrevDayTotalAssets, setMomData, setQoqData, null);
        } else {
            if (!localStorage.getItem('asset_api_url')) setShowSettings(true); 
            setUseMock(true);
        }
    }, [apiUrl]);

    const handleSaveData = () => {
        saveData(apiUrl, stocks, cash, setIsLoading, setIsEditing, (url) => {
            fetchData(url, setStocks, setCash, setPrevDayTotalAssets, setMomData, setQoqData, setIsLoading);
        });
    };

    const handleRefreshPrices = () => {
        if (useMock || !apiUrl) return;
        fetchData(apiUrl, setStocks, setCash, setPrevDayTotalAssets, setMomData, setQoqData, setIsLoading);
    };

    const handleSaveSettings = () => {
        const urlInput = document.getElementById('apiUrlInput').value;
        setApiUrl(urlInput);
        localStorage.setItem('asset_api_url', urlInput);
        setShowSettings(false);
        if(urlInput) {
            setUseMock(false);
            fetchData(urlInput, setStocks, setCash, setPrevDayTotalAssets, setMomData, setQoqData, setIsLoading);
        }
    };

    const toggleEditMode = () => {
        if (isEditing) {
            if (!useMock && apiUrl) handleSaveData();
            else setIsEditing(false);
        } else {
            setIsEditing(true);
        }
    };

    const updateStockLocal = (uiId, field, value) => setStocks(prev => prev.map(stock => stock._ui_id === uiId ? { ...stock, [field]: value } : stock));
    const handleDeleteClick = (uiId) => setDeleteConfirm({ show: true, targetId: uiId });
    const confirmDelete = () => {
        if (deleteConfirm.targetId) setStocks(prev => prev.filter(s => s._ui_id !== deleteConfirm.targetId));
        setDeleteConfirm({ show: false, targetId: null });
    };
    const handleAddStock = () => setStocks([...stocks, { _ui_id: generateId(), id: '', name: '新股票', type: '', account: '口袋', shares: 0, price: 0, yesterdayPrice: 0 }]);
    const handleSettlement = (account) => {
        const amount = Number(settlement[account]);
        if (isNaN(amount) || amount === 0) return;
        setCash(prev => ({ ...prev, [account]: (prev[account] || 0) + amount }));
        setSettlement(prev => ({ ...prev, [account]: 0 }));
    };
    const handleSort = (key) => {
        if (isEditing) return; 
        setSortConfig(prev => ({ key, direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc' }));
    };

    const formatMoney = (n) => Math.round(n || 0).toLocaleString();
    const formatPercent = (n) => (n || 0).toFixed(1) + '%';
    const dateStr = new Date().toLocaleDateString('zh-TW', { month: 'long', day: 'numeric' });
    const weekDay = new Date().toLocaleDateString('zh-TW', { weekday: 'long' });

    const totalStockValue = stocks.reduce((sum, s) => sum + (s.shares * s.price), 0);
    const landBankStockValue = stocks.filter(s => s.account === '土銀').reduce((sum, s) => sum + (s.shares * s.price), 0);
    const pocketStockValue = stocks.filter(s => s.account === '口袋').reduce((sum, s) => sum + (s.shares * s.price), 0);
    const totalCash = Number(cash?.landBank || 0) + Number(cash?.pocket || 0);
    const totalAssets = totalStockValue + totalCash;
    const dailyAssetDiff = totalAssets - prevDayTotalAssets;
    const dailyAssetDiffPercent = prevDayTotalAssets > 0 ? (dailyAssetDiff / prevDayTotalAssets) * 100 : 0;
    const getDiffColor = (val) => val > 0 ? 'text-red-500' : val < 0 ? 'text-green-500' : 'text-gray-500';

    const finalStockList = useMemo(() => {
        const processed = stocks.map((stock) => {
            const marketValue = stock.shares * stock.price;
            const ratio = totalAssets > 0 ? (marketValue / totalAssets) * 100 : 0;
            let dailyDiff = 0;
            if (stock.yesterdayPrice && stock.yesterdayPrice > 0) { 
                dailyDiff = (stock.price - stock.yesterdayPrice) * stock.shares; 
            }
            const dailyImpact = totalAssets > 0 ? (dailyDiff / totalAssets) * 100 : 0;
            return { ...stock, marketValue, ratio, dailyDiff, dailyImpact };
        });
        if (isEditing) return processed;
        return processed.sort((a, b) => {
            let valA, valB;
            if (sortConfig.key === 'marketValue') { valA = a.marketValue; valB = b.marketValue; } 
            else if (sortConfig.key === 'type') { valA = a.type || ''; valB = b.type || ''; } 
            else if (sortConfig.key === 'account') { valA = a.account || ''; valB = b.account || ''; }
            if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
            return 0;
        });
    }, [stocks, totalAssets, sortConfig, isEditing]);

    const groupStats = useMemo(() => {
        const groups = {};
        stocks.forEach(s => {
            const val = s.shares * s.price;
            if (val > 0) {
                const typeName = s.type ? String(s.type).trim() : '未分類';
                groups[typeName] = (groups[typeName] || 0) + val;
            }
        });
        return Object.entries(groups).map(([name, value], idx) => ({ 
            name, value, pct: totalAssets > 0 ? (value / totalAssets) * 100 : 0, color: COLORS.palette[idx % COLORS.palette.length] 
        })).sort((a, b) => b.value - a.value);
    }, [stocks, totalAssets]);

    const individualStats = useMemo(() => {
        const groups = {};
        stocks.forEach(s => {
            const val = s.shares * s.price;
            if (val > 0) {
                const stockId = s.id ? String(s.id).trim() : '未知代號';
                if (!groups[stockId]) groups[stockId] = { name: s.name, value: 0 };
                groups[stockId].value += val;
            }
        });
        return Object.entries(groups).map(([id, data], idx) => ({
            id, name: data.name, value: data.value, pct: totalAssets > 0 ? (data.value / totalAssets) * 100 : 0, color: COLORS.palette[idx % COLORS.palette.length]
        })).sort((a, b) => b.value - a.value);
    }, [stocks, totalAssets]);

    // [BUG FIX 3] Dynamic Account Stats
    const accountStats = useMemo(() => {
        const results = {};
        stocks.forEach(s => {
            const val = s.shares * s.price;
            if (val > 0) {
                const acc = s.account || '未知帳戶';
                const typeName = s.type ? String(s.type).trim() : '未分類';
                if (!results[acc]) results[acc] = {};
                results[acc][typeName] = (results[acc][typeName] || 0) + val;
            }
        });

        const formatData = (data) => Object.entries(data)
            .map(([name, value], idx) => ({
                name, value, pct: totalAssets > 0 ? (value / totalAssets) * 100 : 0, color: COLORS.palette[idx % COLORS.palette.length]
            })).sort((a, b) => b.value - a.value);

        const formattedResults = {};
        // 確保預設的兩個帳戶存在，即使是空陣列也保留順序
        formattedResults['口袋'] = formatData(results['口袋'] || {});
        formattedResults['土銀'] = formatData(results['土銀'] || {});
        
        Object.keys(results).forEach(acc => {
            if (acc !== '口袋' && acc !== '土銀') {
                formattedResults[acc] = formatData(results[acc]);
            }
        });
        return formattedResults;
    }, [stocks, totalAssets]);

    // [BUG FIX 1] NaN fix for calcRealReturn
    const calcRealReturn = (current, baseObj) => {
        if (!baseObj || baseObj.totalAssets <= 0) return 0;
        const { totalAssets: base, periodAdjustment: adj = 0 } = baseObj;
        return (((current - adj) - base) / base) * 100;
    };

    const momPercent = calcRealReturn(totalAssets, momData);
    const qoqPercent = calcRealReturn(totalAssets, qoqData);

    const getSecondaryDiffColor = (val) => val > 0 ? 'text-red-400' : val < 0 ? 'text-green-400' : 'text-gray-400';
    const getTrendIcon = (val) => val > 0 ? '▲' : val < 0 ? '▼' : '-';

    return (
        <div className="min-h-screen bg-gray-50 font-sans pb-24 relative">
            {showSettings && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in">
                    <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm">
                        <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                            <Icons.Settings size={20} className="text-gray-600"/> 連線設定
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Google Apps Script URL</label>
                                <input type="text" defaultValue={apiUrl} id="apiUrlInput" className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="https://script.google.com/..." />
                            </div>
                            <div className="flex gap-2 justify-end pt-2">
                                <button onClick={() => setShowSettings(false)} className="px-4 py-2 text-gray-500 text-sm font-medium hover:bg-gray-100 rounded-lg">取消</button>
                                <button onClick={handleSaveSettings} className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 flex items-center gap-1"><Icons.Check size={16}/> 儲存</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <header className="bg-white shadow-sm sticky top-0 z-20 border-b border-gray-200">
                <div className="max-w-md mx-auto px-4 py-3 flex justify-between items-center">
                    <div>
                        <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                            <span style={{color: COLORS.blue}}>鈔</span><span style={{color: COLORS.green}}>能力</span><span style={{color: COLORS.red}}>雷達</span>
                        </h1>
                        <div className="flex items-center gap-2">
                            <p className="text-xs text-gray-500 flex items-center gap-1"><Icons.Calendar size={12} /> {dateStr} ({weekDay})</p>
                            {isLoading && <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded flex items-center gap-1"><Icons.RefreshCw size={8} className="animate-spin"/> 連線中</span>}
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={() => setShowSettings(true)} className="p-2 rounded-full bg-gray-50 text-gray-400 hover:bg-gray-100"><Icons.Settings size={20} /></button>
                        <button onClick={toggleEditMode} disabled={isLoading} className={`p-2 rounded-full transition-all duration-300 ${isEditing ? 'bg-blue-100 text-blue-600 ring-2 ring-blue-400' : 'bg-gray-100 text-gray-600'}`}>
                            {isEditing ? <Icons.Save size={20} /> : <Icons.Edit2 size={20} />}
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-md mx-auto px-4 py-4 space-y-4">
                {deleteConfirm.show && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-in">
                        <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm text-center">
                            <div className="mx-auto w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-4">
                                <Icons.Trash2 size={24} className="text-red-500" />
                            </div>
                            <h3 className="text-lg font-bold text-gray-800 mb-2">確定要刪除嗎？</h3>
                            <div className="flex gap-3 justify-center mt-6">
                                <button onClick={() => setDeleteConfirm({ show: false, targetId: null })} className="px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl text-sm font-bold flex-1">取消</button>
                                <button onClick={confirmDelete} className="px-4 py-2 bg-red-500 text-white hover:bg-red-600 rounded-xl text-sm font-bold flex-1">刪除</button>
                            </div>
                        </div>
                    </div>
                )}

                {useMock && !apiUrl && !showSettings && (
                    <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-xl text-xs text-yellow-800 flex items-start gap-2 cursor-pointer" onClick={() => setShowSettings(true)}>
                        <span className="text-lg">⚠️</span>
                        <div><p className="font-bold">尚未連線</p><p>點擊此處設定連線，啟用完整功能。</p></div>
                    </div>
                )}

                <div className="bg-white rounded-2xl shadow-sm p-5 border-l-4 border-blue-500">
                    <div className="flex flex-col gap-1 mb-3">
                        <div className="flex items-center justify-end gap-2 text-[11px]">
                            <div className={`font-bold flex items-center ${getDiffColor(dailyAssetDiffPercent)}`}>
                                昨日 {getTrendIcon(dailyAssetDiffPercent)} {Math.abs(dailyAssetDiffPercent).toFixed(1)}%
                            </div>
                            <span className="text-gray-300">|</span>
                            <div className={`font-medium flex items-center ${getSecondaryDiffColor(momPercent)}`}>
                                MoM {getTrendIcon(momPercent)} {Math.abs(momPercent).toFixed(1)}%
                            </div>
                            <span className="text-gray-300">|</span>
                            <div className={`font-medium flex items-center ${getSecondaryDiffColor(qoqPercent)}`}>
                                QoQ {getTrendIcon(qoqPercent)} {Math.abs(qoqPercent).toFixed(1)}%
                            </div>
                            {/* [BUG FIX 2] 💰 icon display fix */}
                            {((momData && (momData.periodAdjustment || 0) !== 0) || (qoqData && (qoqData.periodAdjustment || 0) !== 0)) && (
                                <span className="text-[10px] bg-yellow-100 text-yellow-700 px-1 rounded-sm border border-yellow-200">💰</span>
                            )}
                        </div>
                        <div className="flex justify-between items-baseline">
                            <span className="text-gray-500 text-sm font-medium">總資產淨值</span>
                        </div>
                    </div>
                    
                    <div className="text-3xl font-extrabold text-gray-800 tracking-tight">${formatMoney(totalAssets)}</div>
                    
                    <div className="mt-4 flex h-2 w-full rounded-full overflow-hidden bg-gray-100">
                        <div style={{width: `${totalAssets > 0 ? (totalStockValue/totalAssets)*100 : 0}%`, backgroundColor: COLORS.blue}}></div>
                        <div style={{width: `${totalAssets > 0 ? (totalCash/totalAssets)*100 : 0}%`, backgroundColor: COLORS.yellow}}></div>
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-gray-500 mb-4 border-b border-gray-100 pb-4">
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-blue-500"></div>股票 {totalAssets > 0 ? (totalStockValue/totalAssets*100).toFixed(1) : 0}%</span>
                        <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-yellow-500"></div>現金 {totalAssets > 0 ? (totalCash/totalAssets*100).toFixed(1) : 0}%</span>
                    </div>

                    <div className="flex items-center gap-2 mb-3 border-b border-gray-100 pb-2 overflow-x-auto no-scrollbar">
                        <button onClick={() => setDistTab('type')} className={`text-[10px] font-bold px-3 py-1 rounded-full ${distTab === 'type' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-gray-100'}`}>族群分佈</button>
                        <button onClick={() => setDistTab('stock')} className={`text-[10px] font-bold px-3 py-1 rounded-full ${distTab === 'stock' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-gray-100'}`}>個股佔比</button>
                        <button onClick={() => setDistTab('account')} className={`text-[10px] font-bold px-3 py-1 rounded-full ${distTab === 'account' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-gray-100'}`}>帳戶佔比</button>
                    </div>

                    <div className="space-y-2">
                        {distTab === 'type' && (
                            groupStats.length > 0 ? groupStats.map(g => (
                                <div key={g.name} className="flex items-center gap-2 text-xs">
                                    <div className="w-20 text-gray-600 truncate text-right">{g.name}</div>
                                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                        <div style={{width: `${g.pct}%`, backgroundColor: g.color}} className="h-full rounded-full"></div>
                                    </div>
                                    <div className="w-10 text-right font-medium text-gray-700">{Math.round(g.pct)}%</div>
                                </div>
                            )) : <div className="text-xs text-gray-400 text-center py-2">無族群資料</div>
                        )}
                        {distTab === 'stock' && (
                            individualStats.length > 0 ? individualStats.map(s => (
                                <div key={s.id} className="flex items-center gap-2 text-xs">
                                    <div className="w-20 text-gray-600 truncate text-right">{s.name}</div>
                                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                        <div style={{width: `${s.pct}%`, backgroundColor: s.color}} className="h-full rounded-full"></div>
                                    </div>
                                    <div className="w-10 text-right font-medium text-gray-700">{Math.round(s.pct)}%</div>
                                </div>
                            )) : <div className="text-xs text-gray-400 text-center py-2">無個股資料</div>
                        )}
                        {distTab === 'account' && (
                            <div className="space-y-4">
                                {Object.keys(accountStats).map((acc, index) => (
                                    <div key={acc} className={index > 0 ? "pt-2 border-t border-gray-50" : ""}>
                                        <div className={`text-[10px] font-bold text-gray-400 mb-2 px-1 border-l-2 ml-1 ${acc === '口袋' ? 'border-yellow-400' : acc === '土銀' ? 'border-red-400' : 'border-gray-400'}`}>{acc}帳戶</div>
                                        {accountStats[acc].length > 0 ? accountStats[acc].map(g => (
                                            <div key={g.name} className="flex items-center gap-2 text-xs mb-2">
                                                <div className="w-20 text-gray-600 truncate text-right">{g.name}</div>
                                                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                                    <div style={{width: `${g.pct}%`, backgroundColor: g.color}} className="h-full rounded-full"></div>
                                                </div>
                                                <div className="w-10 text-right font-medium text-gray-700">{Math.round(g.pct)}%</div>
                                            </div>
                                        )) : <div className="text-[10px] text-gray-400 px-1 italic">此帳戶目前無持股</div>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm p-4 border-l-4 border-red-500">
                    <div className="flex flex-col gap-3 mb-4">
                        <div className="flex justify-between items-center">
                            <h2 className="text-gray-700 font-bold flex items-center gap-2"><Icons.PieIcon size={18} className="text-red-500"/> 股票部位</h2>
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-gray-400">市值: {formatMoney(totalStockValue)}</span>
                                {!isEditing && !useMock && (
                                    <button onClick={handleRefreshPrices} disabled={isLoading} className="bg-gray-100 hover:bg-gray-200 text-gray-500 p-1.5 rounded-full transition-colors">
                                        <Icons.RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
                                    </button>
                                )}
                                <button onClick={toggleDisplayMode} className="text-[10px] bg-gray-100 hover:bg-gray-200 text-gray-600 px-2 py-1 rounded-md border border-gray-200 transition-colors font-bold">
                                    {showPercentMode ? "顯示金額" : "顯示影響%"}
                                </button>
                            </div>
                        </div>
                        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                            <span className="text-xs font-bold text-gray-500 flex items-center"><Icons.ArrowUpDown size={12} className="mr-1"/>排序:</span>
                            <button onClick={() => handleSort('type')} disabled={isEditing} className={`px-2 py-1 rounded text-xs border ${sortConfig.key === 'type' && !isEditing ? 'bg-red-50 text-red-600 font-bold' : 'bg-white text-gray-600 disabled:opacity-50'}`}>族群</button>
                            <button onClick={() => handleSort('marketValue')} disabled={isEditing} className={`px-2 py-1 rounded text-xs border ${sortConfig.key === 'marketValue' && !isEditing ? 'bg-red-50 text-red-600 font-bold' : 'bg-white text-gray-600 disabled:opacity-50'}`}>市值</button>
                            <button onClick={() => handleSort('account')} disabled={isEditing} className={`px-2 py-1 rounded text-xs border ${sortConfig.key === 'account' && !isEditing ? 'bg-red-50 text-red-600 font-bold' : 'bg-white text-gray-600 disabled:opacity-50'}`}>帳戶</button>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs text-gray-500 bg-gray-50 border-b">
                                <tr>
                                    <th className="px-1 py-2 font-medium w-1/3">名稱/代號/類別</th>
                                    <th className="px-1 py-2 font-medium text-right w-1/4">{isEditing ? '帳戶/股數' : '淨值'}</th>
                                    <th className="px-1 py-2 font-medium text-right w-1/4">損益/佔總資產</th>
                                    {isEditing && <th className="px-1 py-2 font-medium w-8">刪</th>}
                                </tr>
                            </thead>
                            <tbody>
                                {finalStockList.map((stock) => (
                                    <tr key={stock._ui_id} className="border-b border-gray-50 hover:bg-gray-50">
                                        <td className="px-1 py-3 align-top">
                                            {isEditing ? (
                                                <div className="flex flex-col gap-2">
                                                    <div className="flex gap-1">
                                                        <input className="w-12 text-[10px] border rounded px-1 py-0.5 text-center bg-gray-50" value={stock.id} onChange={(e) => updateStockLocal(stock._ui_id, 'id', e.target.value)} placeholder="ID" />
                                                        <input className="flex-1 text-xs font-bold border rounded px-1 py-0.5" value={stock.name} onChange={(e) => updateStockLocal(stock._ui_id, 'name', e.target.value)} placeholder="名稱" />
                                                    </div>
                                                    <input className="w-full text-[10px] text-blue-600 border border-blue-200 bg-blue-50 rounded px-1 py-0.5" value={stock.type} onChange={(e) => updateStockLocal(stock._ui_id, 'type', e.target.value)} placeholder="輸入類別" />
                                                </div>
                                            ) : (
                                                <div>
                                                    <div className="font-bold text-gray-800 text-sm">{stock.name}</div>
                                                    <div className="flex gap-1 mt-1">
                                                        <span className="text-[10px] bg-gray-100 px-1 rounded text-gray-500">{stock.id}</span>
                                                        <span className="text-[10px] bg-blue-50 text-blue-600 px-1 rounded border border-blue-100">{stock.type}</span>
                                                    </div>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-1 py-3 text-right align-top font-mono">
                                            {isEditing ? (
                                                <div className="flex flex-col gap-2 items-end">
                                                    <input type="text" className="text-xs border rounded px-1 py-0.5 w-16 text-right" value={stock.account} onChange={(e) => updateStockLocal(stock._ui_id, 'account', e.target.value)} placeholder="帳戶"/>
                                                    <div className="flex items-center gap-1">
                                                        <span className="text-[10px] text-gray-400">股</span>
                                                        <input type="number" className="w-16 border border-blue-300 rounded px-1 text-right bg-blue-50 font-bold" value={stock.shares} onChange={(e) => updateStockLocal(stock._ui_id, 'shares', Number(e.target.value))} />
                                                    </div>
                                                    <div className="text-[10px] text-gray-400">現價: {stock.price}</div>
                                                </div>
                                            ) : (
                                                <div>
                                                    <div className="font-medium text-gray-800">${formatMoney(stock.marketValue)}</div>
                                                    <div className="text-[10px] text-gray-400">{stock.account} · {stock.shares}股</div>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-1 py-3 text-right align-top">
                                          <div className="flex flex-col items-end">
                                              <span className="font-medium text-gray-700">{formatPercent(stock.ratio)}</span>
                                              <span className={`text-[10px] mt-0.5 cursor-pointer hover:underline ${getDiffColor(stock.dailyDiff)}`} onClick={toggleDisplayMode}>
                                                  {stock.yesterdayPrice > 0 ? (
                                                      showPercentMode ? (stock.dailyDiff > 0 ? '+' : '') + stock.dailyImpact.toFixed(2) + '%'
                                                      : (stock.dailyDiff > 0 ? '+' : '') + formatMoney(stock.dailyDiff)
                                                  ) : '-'}
                                              </span>
                                          </div>
                                        </td>
                                        {isEditing && (
                                            <td className="px-1 py-3 align-middle text-center">
                                                <button onClick={() => handleDeleteClick(stock._ui_id)} className="text-red-400 hover:text-red-600 p-1"><Icons.Trash2 size={16} /></button>
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {isEditing && (
                            <button onClick={handleAddStock} className="w-full mt-3 py-2 border-2 border-dashed border-gray-300 rounded-xl text-gray-400 hover:border-blue-400 hover:text-blue-500 flex items-center justify-center gap-2"><Icons.Plus size={18} /> 新增持股</button>
                        )}
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm p-4 border-l-4 border-yellow-500">
                    <h2 className="text-gray-700 font-bold mb-3 flex items-center gap-2"><Icons.DollarSign size={18} className="text-yellow-500"/> 現金部位 <span className="text-xs font-normal text-gray-400 ml-auto">總現金: {formatMoney(totalCash)}</span></h2>
                    <div className="space-y-3">
                        {['landBank', 'pocket'].map(acc => (
                            <div key={acc} className="p-3 bg-yellow-50 rounded-xl">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-gray-600 font-medium">{acc === 'landBank' ? '土銀帳戶' : '口袋帳戶'} {isEditing && <span className="text-[10px] bg-blue-100 text-blue-600 px-1 rounded ml-1">編輯</span>}</span>
                                    <span className="font-bold text-gray-800 text-lg">${formatMoney(cash[acc])}</span>
                                </div>
                                {isEditing && (
                                    <div className="mt-2 flex items-center gap-2 bg-white p-2 rounded-lg border border-yellow-200">
                                        <Icons.Calculator size={16} className="text-gray-400"/>
                                        <input type="number" placeholder="+/-" className="flex-1 text-sm outline-none" value={settlement[acc] || ''} onChange={(e) => setSettlement({...settlement, [acc]: e.target.value})} />
                                        <button onClick={() => handleSettlement(acc)} className="bg-yellow-500 text-white text-xs px-3 py-1.5 rounded-md hover:bg-yellow-600 font-medium">更新</button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {isEditing && (
                    <div className="fixed bottom-4 left-0 right-0 px-4 z-30">
                        <div className="bg-blue-600 text-white p-3 rounded-xl shadow-xl flex justify-between items-center animate-in">
                            <span className="font-bold text-sm">編輯模式開啟中</span>
                            <button onClick={toggleEditMode} className="bg-white text-blue-600 px-4 py-1.5 rounded-lg text-xs font-bold shadow-sm">{isLoading ? '同步中...' : '完成並儲存'}</button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
