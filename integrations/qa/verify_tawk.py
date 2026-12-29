"""Validate the public Tawk template offline without private files or dependencies."""
import json
from pathlib import Path

directory = Path(__file__).resolve().parents[1] / 'tawk'
record = json.loads((directory / 'sync-config.example.json').read_text(encoding='utf-8'))
assert record['enabled'] is False
assert record['timezone'] == 'Europe/Rome'
assert record['refresh']['cron'] == '*/15 * * * *'
assert record['refresh']['url'] == 'https://example.invalid/wp-json/luxureat/v1/knowledge-refresh'
assert record['refresh']['continueOnFailure'] is False
assert record['propertyId'] == 'EXAMPLE_PROPERTY' and record['agentId'] == 'EXAMPLE_AGENT'

fetch, condition, update = record['mirrorSteps']
assert fetch['nodeId'] == 'EXAMPLE_HTTP_NODE'
assert fetch['method'] == 'GET' and fetch['continueOnFailure'] is False
field = 'nodes.' + fetch['nodeId'] + '.output.data.body'
assert condition['field'] == field + 'Truncated'
assert condition['match'] == 'Any' and condition['rules'] == ['does not exist', 'is false']
assert condition['else'] == 'End'
assert condition['if'] == update['action'] == 'Update Knowledge Base article'
assert update['body'] == '{{' + field + '}}'
assert update['leaveUnchanged'] == ['title', 'subtitle', 'status']
assert record['limits']['parts'] == len(record['mirrors']) == 32
prefix = 'https://example.invalid/.well-known/luxureat-knowledge/'
for index, mirror in enumerate(record['mirrors'], 1):
    part = f'{index:02d}'
    assert mirror['part'] == part and mirror['source'] == prefix + f'part-{part}.html'
    assert mirror['id'] == 'EXAMPLE_WORKFLOW_' + part
    assert mirror['articleId'] == 'EXAMPLE_ARTICLE_' + part
    assert mirror['cron'] in {f'{i}-59/15 * * * *' for i in range(2, 6)}
summary = record['availability']
assert summary['source'] == prefix + 'availability.txt'
assert summary['body'] == update['body']
assert summary['articleId'] == 'EXAMPLE_SUMMARY_ARTICLE'
assert summary['id'] == 'EXAMPLE_SUMMARY_WORKFLOW'
assert record['refresh']['id'] == 'EXAMPLE_REFRESH'
assert (directory / 'sync-config.json.fernet').is_file()
print('PASS offline template, 32 unique article bindings, refresh, summary and truncation checks.')
