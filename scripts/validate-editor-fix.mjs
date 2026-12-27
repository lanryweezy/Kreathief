#!/usr/bin/env node

/**
 * Validate React #185 Editor Fix
 * 
 * Checks that the AutoLayout useEffect has proper signature-based memoization
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const editorPath = join(__dirname, '..', 'components', 'Editor.tsx');

console.log('🔍 Validating Editor.tsx fix for React #185...\n');

try {
  const content = readFileSync(editorPath, 'utf-8');
  
  const checks = {
    hasSignatureMemo: false,
    hasCorrectDependency: false,
    noDirectArtboardsDependency: false,
  };
  
  // Check 1: Has artboardsSignature useMemo
  if (content.includes('const artboardsSignature = useMemo(')) {
    console.log('✅ artboardsSignature memoization found');
    checks.hasSignatureMemo = true;
  } else {
    console.log('❌ Missing artboardsSignature memoization');
  }
  
  // Check 2: useEffect depends on artboardsSignature
  const useEffectMatch = content.match(/React\.useEffect\([^}]+updateLayers[^}]+\}, \[([^\]]+)\]\);/s);
  if (useEffectMatch) {
    const deps = useEffectMatch[1].trim();
    if (deps === 'artboardsSignature') {
      console.log('✅ useEffect depends on artboardsSignature (correct)');
      checks.hasCorrectDependency = true;
    } else {
      console.log(`❌ useEffect depends on "${deps}" (should be artboardsSignature)`);
    }
  } else {
    console.log('❌ Could not find AutoLayout useEffect');
  }
  
  // Check 3: No direct artboards dependency (would cause loop)
  const badPattern = /}, \[artboards\]\);.*\/\/ AutoLayout/;
  if (!badPattern.test(content)) {
    console.log('✅ No direct artboards dependency (infinite loop prevented)');
    checks.noDirectArtboardsDependency = true;
  } else {
    console.log('❌ WARNING: Direct artboards dependency found (will cause loop!)');
  }
  
  console.log('\n' + '='.repeat(60));
  
  const allPassed = Object.values(checks).every(Boolean);
  
  if (allPassed) {
    console.log('✅ ALL CHECKS PASSED - Editor fix is correct!');
    console.log('\nNext steps:');
    console.log('1. npm run build');
    console.log('2. npm run preview');
    console.log('3. Open editor and verify no crash');
    process.exit(0);
  } else {
    console.log('❌ SOME CHECKS FAILED - Review the errors above');
    process.exit(1);
  }
  
} catch (error) {
  console.error('❌ Error reading Editor.tsx:', error.message);
  process.exit(1);
}
