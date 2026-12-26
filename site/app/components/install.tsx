import { REPO } from "../../site.config.ts";
import { installCommand } from "../artifacts.ts";
import { Command } from "./command.tsx";

export function Install({ plugin, marketplace }: { plugin: string; marketplace: string }) {
  return (
    <div className="install">
      <Command primary>{installCommand(plugin)}</Command>
      <details>
        <summary>For Claude Code older than 2.1.292, use two commands</summary>
        <Command>{`claude plugin marketplace add ${REPO}`}</Command>
        <Command>{`claude plugin install ${plugin}@${marketplace}`}</Command>
      </details>
    </div>
  );
}
