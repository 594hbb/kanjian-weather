export default async function handler(req, res) {
  const apiKey = process.env.CWA_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: '尚未在 Vercel 設定 CWA_API_KEY 授權碼' });
  }

  const baseUrl = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore';

  try {
    // 同時向氣象署抓取：36小時預報、自動氣象站、自動雨量站、天氣警特報、顯著有感地震
    const [fcstRes, obsRes, rainRes, warnRes, eqRes] = await Promise.all([
      fetch(`${baseUrl}/F-C0032-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/O-A0003-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/O-A0002-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/W-C0033-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/E-A0015-001?Authorization=${apiKey}&limit=5`)
    ]);

    const [forecast, observation, rainfall, warnings, earthquakes] = await Promise.all([
      fcstRes.json(),
      obsRes.json(),
      rainRes.json(),
      warnRes.json(),
      eqRes.json()
    ]);

    // 設定 5 分鐘快取，加快打開速度並節省 API 次數
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
    res.status(200).json({
      updatedAt: new Date().toISOString(),
      forecast: forecast.records?.location || [],
      observation: observation.records?.Station || [],
      rainfall: rainfall.records?.Station || [],
      warnings: warnings.records?.location || [],
      earthquakes: earthquakes.records?.Earthquake || []
    });
  } catch (err) {
    res.status(500).json({ error: '抓取氣象署資料失敗', detail: err.message });
  }
}