const fs = require('fs');
const path = require('path');

function findFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  
  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isDirectory()) {
      if (file !== 'node_modules' && file !== 'ios' && file !== 'android' && file !== '.git') {
        findFiles(filePath, fileList);
      }
    } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
      fileList.push(filePath);
    }
  });
  
  return fileList;
}

const files = findFiles('.');

files.forEach(filePath => {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let modified = false;
    
    // Replace import
    if (content.includes('expo-status-bar')) {
      content = content.replace(/from ['"]expo-status-bar['"]/g, "from 'react-native'");
      modified = true;
    }
    
    // Replace StatusBar style="light" with barStyle="light-content"
    if (content.includes('<StatusBar style="light"')) {
      content = content.replace(
        /<StatusBar style="light"([^>]*)>/g,
        '<StatusBar barStyle="light-content" backgroundColor={COLORS.background}$1>'
      );
      modified = true;
    }
    
    // Replace StatusBar style='light' with barStyle="light-content"
    if (content.includes("<StatusBar style='light'")) {
      content = content.replace(
        /<StatusBar style='light'([^>]*)>/g,
        '<StatusBar barStyle="light-content" backgroundColor={COLORS.background}$1>'
      );
      modified = true;
    }
    
    // Replace StatusBar style="dark" with barStyle="dark-content"
    if (content.includes('<StatusBar style="dark"')) {
      content = content.replace(
        /<StatusBar style="dark"([^>]*)>/g,
        '<StatusBar barStyle="dark-content" backgroundColor={COLORS.background}$1>'
      );
      modified = true;
    }
    
    if (modified) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`Fixed: ${filePath}`);
    }
  } catch (error) {
    // Ignore errors
  }
});

console.log('Done fixing expo-status-bar imports');

