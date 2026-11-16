import pluginJs from "@eslint/js";
import tseslint from "typescript-eslint";
import eslintConfigPrettier from "eslint-config-prettier/flat"; // <--- Import ici

export default [
    {
        files: ["**/*.{js,mjs,cjs,ts}"]
    },
    {
        ignores: ["dist/", "node_modules/", "build/"]
    },

    pluginJs.configs.recommended,
    ...tseslint.configs.recommended,
    {
        rules: {
            "@typescript-eslint/no-unused-vars": ["warn", { "argsIgnorePattern": "^_", "ignoreRestSiblings": true }],
            "@typescript-eslint/no-explicit-any": "warn",
            "no-console": "off"
        }
    },
    eslintConfigPrettier
];
