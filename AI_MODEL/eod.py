"""On-demand only. Never schedule, charge or send at import time."""
import json, os, sys, subprocess, tempfile
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parent
BASE = ROOT / 'research/msft_month_baseline'
sys.path[:0] = [str(ROOT.parent / '.risk-deps'), str(BASE)]
import pandas as pd
import numpy as np
import exchange_calendars as xc
import databento as db
import requests

env = os.environ.get

def emit(message, **data):
    print('NEVA '+json.dumps(dict(message=message, **data),allow_nan=False),flush=True)

def session(now):
    cal = xc.get_calendar('XNYS')
    day = cal.date_to_session(now.tz_convert('America/New_York').date(),direction='previous')
    if cal.session_close(day)>now:
        day = cal.previous_session(day)
    return day.date(),cal.session_open(day),cal.session_close(day)

def latest_session(now, info):
    # Both feeds must cover the same regular session, including early closes.
    schemas = info.get('schema') or {}
    ranges = [schemas[name] if schemas else info for name in ('mbo', 'ohlcv-1m')]
    ends = [pd.Timestamp(item['end']) for item in ranges]
    if any(pd.isna(end) or end.tzinfo is None for end in ends):
        raise ValueError('Invalid Databento coverage')
    day, start, end = session(min(now, *ends))
    for item, required in zip(ranges, (start.normalize(), start)):
        if item.get('start') and pd.Timestamp(item['start']) > required:
            raise ValueError('No common session')
    return day, start, end

def acquire(folder,symbol,start,end,client):
    import features as f
    pending=[]
    paths={}
    for name in (symbol,'SPY','QQQ'):
        schema='mbo' if name==symbol else 'ohlcv-1m'
        path=folder/(name+'.'+schema+'.dbn.zst')
        paths[name]=path
        if not path.exists():
            pending.append((path,dict(dataset='XNAS.ITCH',symbols=name,schema=schema,
                start=start.normalize() if schema=='mbo' else start,end=end)))
    if not pending:
        return paths
    for path,q in pending:
        emit('Đang tải '+q['symbols']+' · '+q['schema'])
        part=path.with_suffix('.part')
        part.unlink(missing_ok=True)
        client.timeseries.get_range(**q,path=part)
        layout,rtype=(f.MBO,160) if q['schema']=='mbo' else (f.BAR,33)
        if next(f.dbn_records(part,layout,rtype),None) is None:
            raise ValueError('Dữ liệu trống.')
        part.replace(path)
    return paths

def score(paths,symbol,day,start,end):
    import features as f
    from prepare import ERRORS
    context={s:f.read_context(paths[s]) for s in ('SPY','QQQ')}
    with tempfile.TemporaryDirectory() as tmp:
        audit=f.preprocess(paths[symbol],symbol,day,context,32,Path(tmp),
            bounds=(start.value,int((end-start).total_seconds()/60)))
        if any(audit['audit'].get(k) for k in ERRORS) or audit['market_missing']:
            raise ValueError('Dữ liệu lệnh hoặc ETF không đầy đủ. Không chấm điểm.')
        a,ts,minute=f.session_arrays(SimpleNamespace(path=Path(tmp)/f'{day}_{symbol}.npz'))
        packed=Path(tmp)/'input.npz'
        np.savez(packed,**a,timestamp=ts,minute=minute)
        result=subprocess.run([sys.executable,'-B',str(ROOT/'infer.py'),symbol,str(day),str(packed)],
                              capture_output=True,check=True,timeout=180)
        return json.loads(result.stdout)

MODEL = 'openai/gpt-oss-120b'
REPORT_VERSION = 3

def customer_paragraphs(report):
    points = report['points']
    summary = report['summary']
    day = pd.Timestamp(summary['day']).strftime('%d/%m/%Y')
    symbol = summary['symbol']
    alerts = [p for p in points if p['alert']]
    intro = f"Trong phiên giao dịch ngày {day}, mô hình NevaAI "
    if not alerts:
        return (intro + f"không ghi nhận tín hiệu vượt ngưỡng cảnh báo đối với cổ phiếu {symbol}.", "")
    peak = max(alerts, key=lambda p: p['margin'])
    number = lambda x: f"{x:.5f}".replace('.', ',')
    return (intro + f"ghi nhận dấu hiệu bất thường trong hoạt động giao dịch cổ phiếu {symbol}.",
            f"Thời điểm đáng chú ý nhất là {peak['time']} (giờ New York). "
            f"Điểm mô hình khi đó là {number(peak['energy'])} và ngưỡng cảnh báo là "
            f"{number(peak['threshold'])}. Mức vượt ngưỡng đạt {number(peak['margin'])} điểm, "
            "cao nhất trong phiên.")

def explain(report):
    points=report['points']
    alerts=[p for p in points if p['alert']]
    intro,peak=customer_paragraphs(report)
    close = 'còn cảnh báo' if points[-1]['alert'] else 'không có cảnh báo'
    facts = f"{intro} {peak} Trạng thái khi đóng cửa: {close}."
    if len(alerts)==len(points):
        facts += " Cảnh báo kéo dài suốt phiên. Ngưỡng được hiệu chỉnh năm 2020 và cần được kiểm định lại."
    response=requests.post('https://api.groq.com/openai/v1/chat/completions',
        headers={'Authorization':'Bearer '+env('GROQ_API_KEY')},timeout=90,
        json=dict(model=MODEL,max_completion_tokens=3000,reasoning_effort="low",reasoning_format="hidden",temperature=0.1,messages=[
            dict(role='system',content=(
                'Bạn là biên tập viên NEVA. Viết bằng tiếng Việt trang trọng, rõ ràng cho Quý khách. '
                'Chỉ viết đoạn nhận xét cuối phiên, tối đa hai câu ngắn, dưới 55 từ. '
                'Không nêu số phút, tỷ lệ hoặc thời lượng cảnh báo. '
                'Nêu rõ trạng thái cảnh báo khi đóng cửa. Nếu cảnh báo kéo dài suốt phiên, '
                'nêu việc cần kiểm định lại ngưỡng hiệu chỉnh năm 2020. Nếu không có cảnh báo, '
                'không suy ra cổ phiếu an toàn. Không thêm dữ kiện, nguyên nhân, xác suất, '
                'kết luận thao túng hay lời khuyên mua bán. Không lặp mã, ngày, giờ hay số liệu '
                'đã có trong phần mở đầu và thời điểm đáng chú ý. Hệ thống sẽ thêm lời chào, '
                'khuyến nghị thận trọng, lưu ý và chữ ký. Chỉ trả văn bản thuần, không tiêu đề.')),
            dict(role='user',content=facts)]))
    response.raise_for_status()
    result=response.json()['choices'][0]['message']['content'].replace('**','').strip()
    if not result:
        raise ValueError()
    negative = any(word in result.lower() for word in ('không', 'hết cảnh báo', 'chấm dứt', 'đã kết thúc'))
    if (len(result.split()) > 55 or 'đóng cửa' not in result.lower() or ';' in result
            or 'phút' in result.lower() or any(c.isdigit() for c in result.replace('2020',''))
            or negative == bool(points[-1]['alert'])
            or 'kính gửi' in result.lower() or 'trân trọng' in result.lower()
            or (len(alerts)==len(points) and '2020' not in result)):
        result = ("Cảnh báo kéo dài suốt phiên, đến tận thời điểm đóng cửa." if len(alerts)==len(points)
                  else f"Khi đóng cửa, mô hình {close}.")
        if len(alerts)==len(points):
            result += " Ngưỡng cảnh báo được hiệu chỉnh năm 2020 cần được kiểm định lại."
    return '\n\n'.join(filter(None, (intro,peak,result)))

def save(path,data):
    part=path.with_suffix('.tmp')
    part.write_text(json.dumps(data,allow_nan=False),encoding='utf8')
    part.replace(path)

def run(symbol):
    emit('Đang tìm phiên gần nhất có đủ dữ liệu trên Databento…')
    if not env('DATABENTO_API_KEY'):
        return emit('Chưa cấu hình DATABENTO_API_KEY.')
    try:
        client=db.Historical()
        info=client.metadata.get_dataset_range(dataset='XNAS.ITCH')
        day,start,end=latest_session(pd.Timestamp.now(tz='UTC'),info)
    except Exception:
        return emit('Chưa xác định được phiên có đủ dữ liệu MBO và OHLCV trên Databento.')
    folder=ROOT.parent/'.risk-cache'/str(day)
    folder.mkdir(parents=True,exist_ok=True)
    file=folder/(symbol+'.json')
    emit('Đang kiểm tra dữ liệu phiên…',day=str(day))
    if file.exists():
        report=json.loads(file.read_text(encoding='utf8'))
    else:
        try:
            paths=acquire(folder,symbol,start,end,client)
        except ValueError as e:
            return emit(str(e) if str(e).startswith(('Chưa đủ','Dữ liệu')) else 'Kiểm tra khóa và dữ liệu Databento.')
        except Exception:
            return emit('Không truy vấn được Databento. Kiểm tra khóa, quyền dữ liệu và mạng.')
        emit('Đang dựng sổ lệnh và chạy DHGNN + EBM…')
        try:
            report=score(paths,symbol,day,start,end)
        except Exception:
            return emit('Không thể xác minh dữ liệu hoặc chấm đủ phiên. Không phát cảnh báo.')
        save(file,report)
    finish(file,report)

def finish(file,report):
    for field in ('sent','sending'):
        report.pop(field,None)
    if (report.get('analysis_model') == MODEL and report.get('analysis_version') == REPORT_VERSION
            and report.get('analysis')):
        return emit('Báo cáo đã lưu · GPT-OSS 120B',report=report)
    report.pop('analysis',None)
    emit('Đang soạn báo cáo với GPT-OSS 120B…',report=report)
    if not env('GROQ_API_KEY'):
        return emit('Đã chấm điểm. Cần cấu hình GROQ_API_KEY để tạo báo cáo GPT-OSS 120B.')
    try:
        analysis=explain(report)
    except requests.HTTPError as err:
        message={401:'Khóa Groq không hợp lệ.',429:'Groq đang giới hạn yêu cầu. Hãy thử lại sau.'}
        return emit(message.get(err.response.status_code,'Groq chưa trả được báo cáo. Hãy thử lại sau.'))
    except (requests.RequestException,ValueError,KeyError,TypeError,IndexError,AttributeError):
        return emit('Chưa nhận được báo cáo từ GPT-OSS 120B. Hãy thử lại sau.')
    report.update(analysis=analysis,analysis_model=MODEL,analysis_version=REPORT_VERSION)
    save(file,report)
    emit('Đã hoàn tất phân tích.',report=report)

if __name__=='__main__':
    run(sys.argv[1])
