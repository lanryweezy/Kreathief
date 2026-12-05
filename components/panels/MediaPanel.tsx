import React, { useState } from 'react';
import { AssetsPanel } from './AssetsPanel';
import { UploadsPanel } from './UploadsPanel';
import { PanelHeader } from './PanelHeader';
import { PanelErrorBoundary } from './PanelErrorBoundary';

type AssetTab = 'all' | 'unsplash' | 'pexels' | 'freepik' | 'iconscout';
type Tab = AssetTab | 'uploads';

export const MediaPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [lastAssetTab, setLastAssetTab] = useState<AssetTab>('all');

  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'unsplash', label: 'Unsplash' },
    { id: 'pexels', label: 'Pexels' },
    { id: 'freepik', label: 'Freepik' },
    { id: 'iconscout', label: 'Icons' },
    { id: 'uploads', label: 'Uploads' },
  ];

  const handleTabChange = (id: string) => {
    const nextTab = id as Tab;
    setActiveTab(nextTab);
    if (nextTab !== 'uploads') {
      setLastAssetTab(nextTab);
    }
  };

  return (
    <div className="flex flex-col h-full bg-transparent overflow-hidden">
      <PanelHeader tabs={tabs} activeTabId={activeTab} onTabChange={handleTabChange} />

      <div className="flex-1 overflow-y-auto overflow-x-hidden relative">
        <PanelErrorBoundary panelName="Media">
          {activeTab === 'uploads' && (
            <div className="h-full">
              <UploadsPanel />
            </div>
          )}
          <div className={activeTab === 'uploads' ? 'hidden' : 'h-full'}>
            <AssetsPanel provider={lastAssetTab} />
          </div>
        </PanelErrorBoundary>
      </div>
    </div>
  );
};

export default MediaPanel;
