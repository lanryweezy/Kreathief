import type { NodeGraph } from '../types/nodes';
import { getNodeDefinition } from '../data/nodeDefinitions';

export interface NodeGraphDiagnostic {
  id: string;
  nodeId?: string;
  severity: 'warning' | 'info';
  message: string;
}

/**
 * Fast, deterministic pre-flight validator for a Kreathief NodeGraph.
 * Catches unwired inputs, empty prompts/uploads, and missing export nodes before execution.
 */
export function validateNodeGraph(graph: NodeGraph): NodeGraphDiagnostic[] {
  const issues: NodeGraphDiagnostic[] = [];
  const activeNodes = (graph.nodes || []).filter((n) => n.type !== 'sticky-note' && !n.bypassed);
  if (activeNodes.length === 0) {
    return issues;
  }

  const incomingByNode = new Map<string, Set<string>>();
  for (const w of graph.wires || []) {
    const set = incomingByNode.get(w.toNode) || new Set<string>();
    set.add(w.toPort);
    incomingByNode.set(w.toNode, set);
  }

  for (const node of activeNodes) {
    const def = getNodeDefinition(node.type);
    if (!def) {
      continue;
    }
    const wiredPorts = incomingByNode.get(node.id) || new Set<string>();

    // Check required primary image inputs on non-input nodes
    if (def.category !== 'input' && def.inputs.length > 0) {
      const hasAnyWire = wiredPorts.size > 0;
      if (!hasAnyWire && !(def.category === 'ai' && node.settings?.prompt)) {
        issues.push({
          id: `unwired_${node.id}`,
          nodeId: node.id,
          severity: 'warning',
          message: `"${def.label}" has no connected input wire.`,
        });
      }
    }

    if (node.type === 'text-prompt' && !String(node.settings?.prompt || '').trim()) {
      issues.push({
        id: `empty_prompt_${node.id}`,
        nodeId: node.id,
        severity: 'warning',
        message: 'Text Prompt node is empty.',
      });
    }

    if (node.type === 'image-upload' && !String(node.settings?.src || '').trim()) {
      issues.push({
        id: `empty_upload_${node.id}`,
        nodeId: node.id,
        severity: 'warning',
        message: 'Image Upload node has no image selected.',
      });
    }
  }

  const hasExport = activeNodes.some((n) => {
    const def = getNodeDefinition(n.type);
    return def?.category === 'export';
  });
  if (!hasExport && activeNodes.length >= 2) {
    issues.push({
      id: 'missing_export',
      severity: 'info',
      message: 'Add an "Export to Canvas" node to send the final output to Studio.',
    });
  }

  return issues;
}
