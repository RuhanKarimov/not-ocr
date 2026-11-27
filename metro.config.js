// Expo varsayılan Metro ayarı + tek düzeltme:
// @anthropic-ai/sdk'nin ESM (.mjs) derlemesindeki döngüsel import'lar, geliştirme modunda
// React Refresh'te "Cannot access ... before initialization" hatası veriyor.
// Bu yüzden sadece bu paket için CommonJS derlemesi seçilir.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
const SDK_DIR = path.join('node_modules', '@anthropic-ai', 'sdk');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const fromSdk = context.originModulePath.includes(SDK_DIR);
  if (moduleName.startsWith('@anthropic-ai/sdk') || fromSdk) {
    context = { ...context, unstable_conditionNames: ['require', 'default'] };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
