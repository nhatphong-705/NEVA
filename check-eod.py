import sys
sys.path.insert(0,'AI_MODEL')
import eod as e
from pathlib import Path
day,a,b=e.session(e.pd.Timestamp('2020-12-31T22:00Z'))
print(day,a,b)
paths={s:next(Path('D:/DATA_AI4LIFE').glob('*'+k+'/*'+pattern+'.dbn.zst')) for s,k,pattern in [('MSFT','3PYH','20201231.mbo'),('SPY','7TM9','ohlcv-1m'),('QQQ','NC94','ohlcv-1m')]}
result=e.score(paths,'MSFT',day,a,b)
print(result==e.json.loads(Path('msft-session.json').read_text()),result['summary'])
