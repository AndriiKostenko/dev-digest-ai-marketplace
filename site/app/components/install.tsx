import { REPO } from "../../site.config.ts";
import { Command } from "./command.tsx";

export function Install({ plugin, marketplace }: { plugin: string; marketplace: string }) {
  return (
    <div className="install">
      <Command primary>{`claude plugin install ${plugin} --marketplace ${REPO}`}</Command>
      <details>
        <summary>For Claude Code older than 2.1.292, use two commands</summary>
        <Command>{`claude plugin marketplace add ${REPO}`}</Command>
        <Command>{`claude plugin install ${plugin}@${marketplace}`}</Command>
      </details>
    </div>
  );
}
