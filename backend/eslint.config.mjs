import ts from 'typescript-eslint'
export default [{ignores:['**/node_modules/**','**/dist/**']},...ts.configs.recommended,{rules:{'@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_'}]}}]
