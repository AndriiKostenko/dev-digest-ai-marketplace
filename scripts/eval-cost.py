#!/usr/bin/env python3
"""Summarize tokens, calls, cost and time of `claude plugin eval` runs.

Run the eval with --keep-temp and --json <file>, then pass one or more of those files. The cost leaves out the judge.
"""
import json
import statistics
import sys
from pathlib import Path


def read_run(run):
    """Read the numbers of one run from its trace."""
    events = [json.loads(line) for line in Path(run["tracePath"]).read_text().splitlines() if line.strip()]
    # An agent that runs in the background gives several results. The totals in the last one cover the whole run.
    result = [event for event in events if event.get("type") == "result"][-1]
    messages, tools = set(), set()
    for event in events:
        if event.get("type") == "assistant":
            messages.add(event["message"]["id"])
            tools |= {block["id"] for block in event["message"]["content"] if block["type"] == "tool_use"}
    usage = result["modelUsage"].values()
    return {
        "score": run["score"],
        "cost, $": result["total_cost_usd"],
        "time, s": run["durationSeconds"],
        "input": sum(model["inputTokens"] for model in usage),
        "output": sum(model["outputTokens"] for model in usage),
        "cache read": sum(model["cacheReadInputTokens"] for model in usage),
        "cache write": sum(model["cacheCreationInputTokens"] for model in usage),
        "API calls": len(messages),
        "tool calls": len(tools),
        **{f"cost {name}, $": model["costUSD"] for name, model in result["modelUsage"].items()},
    }


def main():
    for path in sys.argv[1:]:
        for case in json.loads(Path(path).read_text())["cases"]:
            for arm, runs in case["arms"].items():
                rows = [read_run(run) for run in runs]
                if not rows:
                    continue
                print(f"\n{case['name']}, {arm} plugin, {len(rows)} run(s), {path}")
                for key in dict.fromkeys(key for row in rows for key in row):
                    values = [row.get(key, 0) for row in rows]
                    shown = "  ".join(f"{value:>9.4g}" if isinstance(value, float) else f"{value:>9}" for value in values)
                    print(f"  {key:<28} {shown}   median {statistics.median(values):.6g}")


if __name__ == "__main__":
    main()
