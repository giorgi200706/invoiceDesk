"""Reads and edits backup .xlsx files with openpyxl: a real third-party program, not the app's own reader.

Usage (called by the e2e tests):
  python3 xlsx_tool.py inspect FILE             -> JSON summary on stdout
  python3 xlsx_tool.py edit IN OUT OPS_JSON     -> applies ops, saves (openpyxl writes shared strings)
  python3 xlsx_tool.py random OUT               -> an unrelated workbook
Ops: {"set": [sheet, "A1", value]}, {"append": [sheet, [values]]}, {"delete_row": [sheet, row]}
"""
import json
import sys

import openpyxl


def inspect(path):
    wb = openpyxl.load_workbook(path)
    out = {"sheets": {}}
    for ws in wb.worksheets:
        rows = [[c.value for c in r] for r in ws.iter_rows()]
        out["sheets"][ws.title] = {
            "state": ws.sheet_state,
            "rows": rows,
            "types": [[type(c.value).__name__ for c in r] for r in ws.iter_rows()],
        }
    print(json.dumps(out, ensure_ascii=False, default=str))


def edit(src, dst, ops):
    wb = openpyxl.load_workbook(src)
    for op in ops:
        kind, args = next(iter(op.items()))
        ws = wb[args[0]]
        if kind == "set":
            ws[args[1]] = args[2]
        elif kind == "append":
            ws.append(args[1])
        elif kind == "delete_row":
            ws.delete_rows(args[1])
        else:
            raise SystemExit("unknown op " + kind)
    wb.save(dst)


def random_book(dst):
    wb = openpyxl.Workbook()
    wb.active.title = "Budget"
    wb.active.append(["month", "spent"])
    wb.active.append(["January", 120.5])
    wb.save(dst)


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "inspect":
        inspect(sys.argv[2])
    elif cmd == "edit":
        edit(sys.argv[2], sys.argv[3], json.loads(sys.argv[4]))
    elif cmd == "random":
        random_book(sys.argv[2])
    else:
        raise SystemExit("unknown command " + cmd)
