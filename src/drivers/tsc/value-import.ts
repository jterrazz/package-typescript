import ts from 'typescript';

export function importsDefault(file: string, text: null | string, specifier: string): boolean {
    if (text === null) {
        return false;
    }
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);

    return source.statements.some(
        (statement) =>
            ts.isImportDeclaration(statement) &&
            ts.isStringLiteral(statement.moduleSpecifier) &&
            statement.moduleSpecifier.text === specifier &&
            statement.importClause?.name !== undefined &&
            statement.importClause.phaseModifier === undefined,
    );
}
