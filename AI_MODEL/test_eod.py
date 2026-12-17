import json, tempfile, unittest
from unittest.mock import patch, Mock
from pathlib import Path
import eod

class EodTests(unittest.TestCase):
    def test_calendar(self):
        for now,day,n in [('2026-12-21T14:00Z','2026-12-18',390),
                          ('2026-11-27T18:01Z','2026-11-27',210)]:
            d,a,b=eod.session(eod.pd.Timestamp(now))
            self.assertEqual((str(d),(b-a).total_seconds()/60),(day,n))

    def test_direct_download_once(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(eod.db,'Historical') as db, patch('features.dbn_records',side_effect=lambda *args:iter([1])):
            client=db.return_value
            client.metadata.get_dataset_range.return_value={'end':'2026-12-20T00:00Z'}
            client.timeseries.get_range.side_effect=lambda path,**kwargs:path.write_bytes(b'data')
            _,a,b=eod.session(eod.pd.Timestamp('2026-12-17T22:00Z'))
            for _ in range(2):
                eod.acquire(Path(folder),'MSFT',a,b,client)
            self.assertEqual(client.timeseries.get_range.call_count,3)
            client.metadata.get_cost.assert_not_called()

    def test_latest_available(self):
        now=eod.pd.Timestamp('2026-12-17T02:20Z')
        for mbo,bars,expected in [
            ('2026-12-16T05:00Z','2026-12-16T21:00Z','2026-12-15'),
            ('2026-12-16T21:00Z','2026-12-16T20:59Z','2026-12-15'),
            ('2026-12-16T21:00Z','2026-12-16T21:00Z','2026-12-16'),
            ('2026-12-20T21:00Z','2026-12-20T21:00Z','2026-12-16'),
            ('2026-11-30T15:00Z','2026-11-27T18:00Z','2026-11-27'),
            ('2026-11-27T17:59Z','2026-11-27T18:00Z','2026-11-25')]:
            info={'schema':{'mbo':{'end':mbo},'ohlcv-1m':{'end':bars}}}
            self.assertEqual(str(eod.latest_session(now,info)[0]),expected)

    def test_groq(self):
        report=dict(summary=dict(symbol='MSFT',day='2020-12-31'),points=[dict(time='09:31',margin=1,energy=3,threshold=2,alert=True)])
        with patch.object(eod.requests,'post') as post, patch.object(eod,'env',return_value='test'):
            line='Cảnh báo kéo dài đến khi đóng cửa. Cần kiểm định lại ngưỡng hiệu chỉnh năm 2020.'
            post.return_value.json.return_value={'choices':[{'message':{'content':line}}]}
            body=eod.explain(report)
            self.assertNotRegex(body,r'\b1/1\b')
            self.assertNotIn('phút',body)
            for text in ('31/12/2020','MSFT','NevaAI','09:31','1,00000 điểm',line):
                self.assertIn(text,body)
            report['points'][0].update(alert=False,margin=-1,energy=1)
            quiet=eod.explain(report)
            self.assertIn('không ghi nhận',quiet)
            self.assertNotIn('phút',quiet)
            self.assertNotIn('đáng chú ý',quiet)
            self.assertNotIn(line,quiet)
            self.assertEqual(post.call_args.args[0],'https://api.groq.com/openai/v1/chat/completions')
            self.assertEqual(post.call_args.kwargs['json']['model'],'openai/gpt-oss-120b')

    def test_report_cached(self):
        report=dict(summary=dict(symbol='MSFT',day='2020-12-31'),points=[dict(time='09:31',margin=1,alert=True)])
        with tempfile.TemporaryDirectory() as tmp, patch.object(eod.db,'Historical') as db, patch.multiple(eod,
            ROOT=Path(tmp)/'app',env=Mock(return_value='test'),emit=Mock(),
            acquire=Mock(),score=Mock(return_value=report),
            explain=Mock(return_value='MSFT 1/1 09:31')):
            db.return_value.metadata.get_dataset_range.return_value={'end':'2020-12-31T21:00Z'}
            eod.run('MSFT')
            eod.run('MSFT')
            for step in (eod.acquire,eod.score,eod.explain):
                step.assert_called_once()

if __name__=='__main__':
    unittest.main()
