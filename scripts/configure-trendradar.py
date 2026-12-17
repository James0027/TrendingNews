"""Configure an independent pinned TrendRadar checkout for this aggregator.
Keeps GPL code separate; no credentials are copied or required by default.
"""
import json
import os
import sys
from pathlib import Path
import yaml

radar = Path(sys.argv[1]).resolve()
project = Path(__file__).resolve().parent.parent
config_path = radar / 'config/config.yaml'
config = yaml.safe_load(config_path.read_text(encoding='utf-8'))
sources = json.loads((project / 'shared/sources.json').read_text(encoding='utf-8'))
config['app']['show_version_update'] = False
config['advanced']['version_check_url'] = ''
config['advanced']['configs_version_check_url'] = ''
config['app']['timezone'] = 'Asia/Shanghai'
config['platforms']['api_url'] = os.getenv('COLLECT_ORIGIN', 'http://127.0.0.1:3000') + '/api/s'
config['platforms']['sources'] = [{'id': key, 'name': value['name'] + (' · ' + value['title'] if value.get('title') else '')} for key, value in sources.items() if not value.get('redirect') and value.get('type') == 'hottest' and value.get('disable') is not True]
config['rss']['enabled'] = True
config['rss']['feeds'] = [
    {'id': 'bbc', 'name': 'BBC World', 'url': 'https://feeds.bbci.co.uk/news/world/rss.xml'},
    {'id': 'guardian', 'name': 'The Guardian World', 'url': 'https://www.theguardian.com/world/rss'},
    {'id': 'hacker-news', 'name': 'Hacker News', 'url': 'https://hnrss.org/frontpage'},
]
config['notification']['enabled'] = False
for key in ['ai_analysis', 'ai_translation', 'ai_filter']:
    config[key]['enabled'] = False
config['storage']['backend'] = 'local'
config['storage']['local']['data_dir'] = 'runtime-output'
config['storage']['local']['retention_days'] = 14
config['report']['mode'] = 'daily'
config_path.write_text(yaml.safe_dump(config, allow_unicode=True, sort_keys=False), encoding='utf-8')
words = project / 'integrations/trendradar/frequency_words.txt'
(radar / 'config/frequency_words.txt').write_text(words.read_text(encoding='utf-8'), encoding='utf-8')
print('Configured independent TrendRadar checkout: ' + str(radar))
