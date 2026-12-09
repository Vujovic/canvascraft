// @ts-check

/** @type {Partial<import("typedoc").TypeDocOptions & import("typedoc-plugin-markdown").PluginOptions>} */
export default {
  entryPoints: ["../packages/core/src/index.ts"],
  tsconfig: "../packages/core/tsconfig.json",
  out: "api",
  plugin: ["typedoc-plugin-markdown", "typedoc-vitepress-theme"],
  docsRoot: ".",
  readme: "none",
  groupOrder: ["Functions", "Variables", "Classes", "Interfaces", "Type Aliases", "Namespaces"],
  router: "structure",
  treatWarningsAsErrors: true,
  disableSources: true,
  hideBreadcrumbs: true,
  hidePageHeader: true,
  pageTitleTemplates: {
    index: "API reference",
    module: "{name}",
    member: ({ rawName }) => rawName.split("<")[0],
  },
  useCodeBlocks: true,
  expandParameters: true,
  indexFormat: "table",
  parametersFormat: "table",
  interfacePropertiesFormat: "table",
  typeAliasPropertiesFormat: "table",
  typeDeclarationFormat: "table",
  tableColumnSettings: {
    hideSources: true,
    hideInherited: true,
    hideModifiers: true,
    hideOverrides: true,
    leftAlignHeaders: true,
  },
}
