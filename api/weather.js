export default async function handler(req, res) {
  const apiKey = process.env.CWA_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: '尚未在 Vercel 設定 CWA_API_KEY 授權碼' });
  }

  const baseUrl = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore';

  try {
    // 同時抓取：36小時預報、一週預報、自動氣象站、自動雨量站、天氣警特報、顯著有感地震(10筆)、紫外線、颱風路徑(W-C0034-005)
    const [fcstRes, weekRes, obsRes, rainRes, warnRes, eqRes, uvRes, tyRes] = await Promise.all([
      fetch(`${baseUrl}/F-C0032-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/F-D0047-091?Authorization=${apiKey}`),
      fetch(`${baseUrl}/O-A0003-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/O-A0002-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/W-C0033-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/E-A0015-001?Authorization=${apiKey}&limit=10`),
      fetch(`${baseUrl}/O-A0005-001?Authorization=${apiKey}`),
      fetch(`${baseUrl}/W-C0034-005?Authorization=${apiKey}`).catch(() => null)
    ]);

    const [forecast, weekForecast, observation, rainfall, warnings, earthquakes, uv] = await Promise.all([
      fcstRes.json(),
      weekRes.json(),
      obsRes.json(),
      rainRes.json(),
      warnRes.json(),
      eqRes.json(),
      uvRes.json()
    ]);

    let typhoon = [];
    if (tyRes && tyRes.ok) {
      const tyJson = await tyRes.json();
      typhoon = tyJson.records?.tropicalCyclones?.tropicalCyclone || [];
    }

    const ts = Date.now();
    const imagery = {
      radarTaiwan: `https://cwaopendata.s3.ap-northeast-1.amazonaws.com/Observation/O-A0058-003.png?t=${ts}`,
      radarLarge: `https://cwaopendata.s3.ap-northeast-1.amazonaws.com/Observation/O-A0058-001.png?t=${ts}`,
      satColor: `https://www.cwa.gov.tw/Data/satellite/TWI_IR1_CR_800/TWI_IR1_CR_800.jpg?t=${ts}`,
      satEnhanced: `https://www.cwa.gov.tw/Data/satellite/TWI_IR1_MB_800/TWI_IR1_MB_800.jpg?t=${ts}`
    };

    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate');
    res.status(200).json({
      updatedAt: new Date().toISOString(),
      forecast: forecast.records?.location || [],
      weekForecast: weekForecast.records?.Locations?.[0]?.Location || weekForecast.records?.locations?.[0]?.location || [],
      observation: observation.records?.Station || [],
      rainfall: rainfall.records?.Station || [],
      warnings: warnings.records?.location || [],
      earthquakes: earthquakes.records?.Earthquake || [],
      uv: uv.records?.weatherElement?.location || [],
      typhoon,
      imagery
    });
  } catch (err) {
    res.status(500).json({ error: '抓取氣象署資料失敗', detail: err.message });
  }
}
