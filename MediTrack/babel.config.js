const fs = require('fs');
const path = require('path');

function loadDotEnv() {
  const envPath = path.join(__dirname, '.env');
  const vars = {};
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }
      const eqIndex = line.indexOf('=');
      if (eqIndex === -1) {
        continue;
      }
      const key = line.slice(0, eqIndex).trim();
      let value = line.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      vars[key] = value;
    }
  }
  return vars;
}

function inlinePublicEnvPlugin({types: t}) {
  if (process.env.NODE_ENV === 'test') {
    return {visitor: {}};
  }
  const dotEnv = loadDotEnv();
  return {
    visitor: {
      MemberExpression(memberPath) {
        if (
          memberPath.parentPath.isAssignmentExpression({left: memberPath.node}) ||
          memberPath.parentPath.isUnaryExpression({operator: 'delete'})
        ) {
          return;
        }
        if (
          memberPath.get('object').matchesPattern('process.env') &&
          memberPath.node.property &&
          !memberPath.node.computed
        ) {
          const name = memberPath.node.property.name;
          if (name && name.startsWith('EXPO_PUBLIC_')) {
            const val =
              process.env[name] !== undefined ? process.env[name] : dotEnv[name];
            memberPath.replaceWith(
              val !== undefined ? t.stringLiteral(val) : t.identifier('undefined'),
            );
          }
        }
      },
    },
  };
}

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [inlinePublicEnvPlugin],
};
