/**
 * ESLint 9 flat-config snippet that bans React useEffect.
 * Copy from tooling/react/no-use-effect/ into the target repo.
 *
 * Merge the exported object into your eslint.config.js / eslint.config.mjs
 * array, or copy the rules into an existing config block.
 *
 * Pair this with no-use-effect.mjs when you want the same AST coverage in
 * CI even if ESLint is skipped.
 */

export const noUseEffect = {
  files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        paths: [
          {
            name: "react",
            importNames: ["useEffect"],
            message: "useEffect is forbidden.",
          },
        ],
      },
    ],
    "no-restricted-syntax": [
      "error",
      {
        selector: "ImportSpecifier[imported.name='useEffect']",
        message: "importing useEffect is forbidden",
      },
      {
        selector: "ImportSpecifier[imported.value='useEffect']",
        message: "importing useEffect is forbidden",
      },
      {
        selector: "MemberExpression[property.name='useEffect']",
        message: "accessing .useEffect is forbidden",
      },
      {
        selector: "MemberExpression[computed=true][property.value='useEffect']",
        message: "indexing ['useEffect'] is forbidden",
      },
      {
        selector:
          "MemberExpression[computed=true][property.type='TemplateLiteral'][property.expressions.length=0][property.quasis.0.value.cooked='useEffect']",
        message: "indexing [`useEffect`] is forbidden",
      },
      {
        selector: "ObjectPattern > Property[key.name='useEffect']",
        message: "destructuring useEffect is forbidden",
      },
      {
        selector: "ObjectPattern > Property[key.value='useEffect']",
        message: "destructuring useEffect is forbidden",
      },
      {
        selector: "CallExpression[callee.name='useEffect']",
        message: "calling useEffect() is forbidden",
      },
    ],
  },
};

export default [noUseEffect];
