const CACHE_KEY = 'money_radar_cache_v3';

export const fetchData = async (url, setStocks, setCash, setPrevDayTotalAssets, setMomData, setQoqData, setIsLoading) => {
    if (!url) return;
    if (setIsLoading) setIsLoading(true);
    
    try {
        const response = await fetch(url);
        const result = await response.json();
        if (result.status === 'success') {
            const loadedStocks = result.stocks.map(s => ({
                ...s,
                _ui_id: Math.random().toString(36).substr(2, 9),
                yesterdayPrice: Number(s.yesterdayPrice) || 0 
            }));
            const loadedCash = result.cash;

            setStocks(loadedStocks);
            setCash(loadedCash);
            if (result.lastHistory) setPrevDayTotalAssets(result.lastHistory.totalAssets);
            if (result.momHistory) setMomData(result.momHistory);
            if (result.qoqHistory) setQoqData(result.qoqHistory);

            localStorage.setItem(CACHE_KEY, JSON.stringify({
                stocks: loadedStocks,
                cash: loadedCash,
                prevDayTotalAssets: result.lastHistory ? result.lastHistory.totalAssets : 0,
                momData: result.momHistory,
                qoqData: result.qoqHistory,
                timestamp: new Date().getTime()
            }));
        }
    } catch (error) {
        console.error("Fetch error:", error);
    }
    if (setIsLoading) setIsLoading(false);
};

export const saveData = async (url, stocks, cash, setIsLoading, setIsEditing, fetchDataCallback) => {
    if (!url) {
        alert("請先設定 Google Apps Script 網址。");
        return;
    }
    setIsLoading(true);
    try {
        const payload = { stocks: stocks, cash: cash };
        await fetch(url, { method: 'POST', body: JSON.stringify(payload) });
        alert("儲存成功！今日資產紀錄已更新。");
        setIsEditing(false);
        fetchDataCallback(url);
    } catch (error) {
        alert("儲存失敗: " + error.message);
    }
    setIsLoading(false);
};
