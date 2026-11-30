// Written by the module's setup (`setup/register-plugins.ts`) as a Nitro virtual module.
declare module '#jade-init-script' {
  const sources: { init: string, resolver: string }
  export default sources
}
