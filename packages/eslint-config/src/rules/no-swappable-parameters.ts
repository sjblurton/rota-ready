import { AST_NODE_TYPES, type ParserServicesWithTypeInformation, type TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';
import ts from 'typescript';

const PRIMITIVE =
  ts.TypeFlags.StringLike |
  ts.TypeFlags.NumberLike |
  ts.TypeFlags.BooleanLike |
  ts.TypeFlags.BigIntLike |
  ts.TypeFlags.ESSymbolLike;

const FUNCTIONS = [
  'FunctionDeclaration',
  'MethodDefinition > FunctionExpression',
  'PropertyDefinition:not([typeAnnotation]) > ArrowFunctionExpression',
  'VariableDeclarator:not([id.typeAnnotation]) > :matches(ArrowFunctionExpression, FunctionExpression).init',
].join(', ');

type FunctionNode = TSESTree.ArrowFunctionExpression | TSESTree.FunctionDeclaration | TSESTree.FunctionExpression;

type PrimitiveParameter = { type: ts.Type };

function isPrimitive(type: ts.Type): boolean {
  if (type.isUnion()) {
    return type.types.every(isPrimitive);
  }
  if (type.isIntersection()) {
    return type.types.some(isPrimitive);
  }
  return (type.flags & PRIMITIVE) !== 0;
}

function withoutDefault(parameter: TSESTree.Parameter) {
  if (parameter.type === AST_NODE_TYPES.TSParameterProperty) {
    return parameter.parameter.type === AST_NODE_TYPES.AssignmentPattern
      ? parameter.parameter.left
      : parameter.parameter;
  }
  return parameter.type === AST_NODE_TYPES.AssignmentPattern ? parameter.left : parameter;
}

function isFunctionNode(node: unknown): node is FunctionNode {
  return typeof node === 'object' && node !== null && 'params' in node;
}

function hasTypeInformation(services: unknown): services is ParserServicesWithTypeInformation {
  return typeof services === 'object' && services !== null && 'program' in services && services.program !== null;
}

function typedServices(context: Rule.RuleContext) {
  const services: unknown = context.sourceCode.parserServices;
  if (!hasTypeInformation(services)) {
    throw new Error(`no-swappable-parameters needs type information for ${context.filename}`);
  }
  return services;
}

export const noSwappableParameters: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      swappable:
        'These still compile in the wrong order: {{names}}. Take them as fields of one object, { {{names}} }, and keep a database client or transaction first, on its own.',
    },
  },
  create(context) {
    const services = typedServices(context);
    const checker = services.program.getTypeChecker();

    function primitiveParameter(parameter: TSESTree.Parameter) {
      const node = withoutDefault(parameter);
      if (node.type !== AST_NODE_TYPES.Identifier || node.name === 'this') {
        return [];
      }
      const declared = services.getTypeAtLocation(node);
      const type = checker.getNonNullableType(checker.getBaseConstraintOfType(declared) ?? declared);
      if (!isPrimitive(type)) {
        return [];
      }
      return [{ node, type }];
    }

    function hasSwapPartner(parameter: PrimitiveParameter, others: PrimitiveParameter[]) {
      return others.some(
        (other) =>
          other !== parameter &&
          checker.isTypeAssignableTo(parameter.type, other.type) &&
          checker.isTypeAssignableTo(other.type, parameter.type),
      );
    }

    return {
      [FUNCTIONS](node: Rule.Node) {
        const functionNode: unknown = node;
        if (!isFunctionNode(functionNode)) {
          return;
        }
        const parameters = functionNode.params.flatMap(primitiveParameter);
        const swappable = parameters.filter((parameter) => hasSwapPartner(parameter, parameters));
        const [, second] = swappable;
        if (second) {
          context.report({
            loc: second.node.loc,
            messageId: 'swappable',
            data: { names: swappable.map(({ node }) => node.name).join(', ') },
          });
        }
      },
    };
  },
};
