import { REPO } from "../../site.config.ts";
import { t } from "../../texts/text.ts";
import { installCommand } from "../artifacts.ts";
import { Command } from "./command.tsx";

export function Install({ plugin, marketplace }: { plugin: string; marketplace: string }) {
  return (
    <div className="install">
      <Command primary>{installCommand(plugin)}</Command>
      <details>
        <summary>{t("install.oldVersion")}</summary>
        <Command>{`claude plugin marketplace add ${REPO}`}</Command>
        <Command>{`claude plugin install ${plugin}@${marketplace}`}</Command>
      </details>
    </div>
  );
}
