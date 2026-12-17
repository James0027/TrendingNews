"""Run the independent upstream application unattended without opening desktop tabs."""
from trendradar.__main__ import NewsAnalyzer
from trendradar.core import load_config
from pathlib import Path
import shutil
import time
import os
import sys

if len(sys.argv) > 1:
    os.chdir(Path(sys.argv[1]).resolve())

class UnattendedAnalyzer(NewsAnalyzer):
    def _should_open_browser(self):
        return False

started = time.time()
UnattendedAnalyzer(config=load_config()).run()
# Upstream currently writes HTML under output/ regardless of database data_dir.
report = Path('output/html/latest/daily.html')
if not report.exists() or report.stat().st_mtime < started:
    raise RuntimeError('TrendRadar did not generate a new daily report')
target = Path('runtime-output/report.html')
target.parent.mkdir(parents=True, exist_ok=True)
shutil.copyfile(report, target)
print('Verified fresh report: ' + str(target.resolve()))
