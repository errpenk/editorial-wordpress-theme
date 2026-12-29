"""Offline recovery of the Tawk reference. No service credentials or network calls."""
import argparse
import json
import os
from pathlib import Path
import tempfile

from cryptography.fernet import Fernet, InvalidToken

HERE = Path(__file__).resolve().parent
BACKUP = HERE / 'sync-config.json.fernet'
REPO = HERE.parents[1]


def validate(data):
    record = json.loads(data)
    if record.get('format') != 'luxureat-tawk-recovery-reference-v1':
        raise ValueError('Unexpected recovery format')
    rows = record['mirrors']
    targets = rows + [record['availability']]
    count = record['limits']['parts']
    if (count < 1 or len(rows) != count or
            {r['part'] for r in rows} != {f'{i:02d}' for i in range(1, count + 1)} or
            len({r['articleId'] for r in targets}) != len(targets) or
            len({r['id'] for r in targets + [record['refresh']]}) != len(targets) + 1):
        raise ValueError('Missing or duplicate mappings')
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--key', required=True, type=Path, help='Local Fernet key file outside this repository')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--export', type=Path, help='Write a new private JSON file outside the repository')
    mode.add_argument('--seal', type=Path, help='Replace the encrypted reference from a private JSON file')
    args = parser.parse_args()
    for path in (args.key, args.export, args.seal):
        if path and REPO in path.resolve().parents:
            parser.error('Keep private files outside the source tree')
    cipher = Fernet(args.key.read_bytes().strip())
    if args.seal:
        data = args.seal.read_bytes()
        count = validate(data)
        token = cipher.encrypt(data)
        if cipher.decrypt(token) != data:
            raise ValueError('Round-trip check failed')
        with tempfile.TemporaryDirectory(dir=HERE) as tmp:
            staged = Path(tmp) / BACKUP.name
            staged.write_bytes(token)
            staged.replace(BACKUP)
    else:
        data = cipher.decrypt(BACKUP.read_bytes())
        count = validate(data)
        if args.export:
            fd = os.open(args.export, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, 'wb') as output:
                output.write(data)
    print(f'Verified {count} parts, one refresh and one summary locally.')


if __name__ == '__main__':
    try:
        main()
    except (InvalidToken, ValueError, KeyError, TypeError, AttributeError):
        raise SystemExit('Check the recovery key, encrypted export and mapping format.') from None
