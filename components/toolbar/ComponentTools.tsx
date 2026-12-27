import React from 'react';
import { Icons } from '../../constants';
import { IconButton } from './ToolbarShared';
import { Layer } from '../../types';

interface ComponentToolsProps {
  selectedLayer: Layer;
  handleUpdateLayer: (changes: any) => void;
}

export const ComponentTools = React.memo(({ selectedLayer, handleUpdateLayer }: ComponentToolsProps) => {
  const isComponent =
    (selectedLayer.type as string) === 'component_instance' || (selectedLayer.type as string) === 'component_master';

  if (!isComponent) {
    return null;
  }

  return (
    <IconButton
      icon={Icons.PackageOpen}
      label="Detach Component"
      onClick={() => handleUpdateLayer({ type: 'group' })}
      className="text-zinc-200"
    />
  );
});

ComponentTools.displayName = 'ComponentTools';
