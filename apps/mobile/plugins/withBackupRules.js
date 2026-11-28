const {
  withAndroidManifest,
  withDangerousMod,
} = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

const DATA_EXTRACTION_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    <exclude domain="root" path="." />
  </cloud-backup>
  <device-transfer>
    <exclude domain="root" path="." />
  </device-transfer>
</data-extraction-rules>
`;

const BACKUP_RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <exclude domain="root" path="." />
  <exclude domain="file" path="." />
  <exclude domain="database" path="." />
  <exclude domain="sharedpref" path="." />
</full-backup-content>
`;

function withBackupManifest(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) {
      app.$["android:allowBackup"] = "false";
      app.$["android:dataExtractionRules"] = "@xml/data_extraction_rules";
      app.$["android:fullBackupContent"] = "@xml/backup_rules";
    }
    return cfg;
  });
}

function withBackupXmlFiles(config) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const resXmlDir = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "xml",
      );
      if (!fs.existsSync(resXmlDir)) {
        fs.mkdirSync(resXmlDir, { recursive: true });
      }

      fs.writeFileSync(
        path.join(resXmlDir, "data_extraction_rules.xml"),
        DATA_EXTRACTION_RULES_XML,
        "utf8",
      );
      fs.writeFileSync(
        path.join(resXmlDir, "backup_rules.xml"),
        BACKUP_RULES_XML,
        "utf8",
      );
      return cfg;
    },
  ]);
}

module.exports = function withBackupRules(config) {
  return withBackupXmlFiles(withBackupManifest(config));
};
