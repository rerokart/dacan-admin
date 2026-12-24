"use client";

import React from "react";
import { useTabsContext } from "./Tabs";

export interface TabPanelProps {
  value: string;
  children: React.ReactNode;
  className?: string;
  /**
   * Keep the panel mounted (hidden) while another tab is open, so work running inside it
   * (uploads, crop queues) is not cut off by a tab switch. Default: unmount when hidden.
   */
  keepMounted?: boolean;
}

export const TabPanel: React.FC<TabPanelProps> = ({
  value,
  children,
  className = "",
  keepMounted = false,
}) => {
  const { activeTab } = useTabsContext();
  const active = activeTab === value;

  if (!active && !keepMounted) {
    return null;
  }

  return (
    <div
      role="tabpanel"
      hidden={!active}
      tabIndex={active ? 0 : -1}
      className={`pt-4 focus:outline-none ${className}`}
    >
      {children}
    </div>
  );
};

export default TabPanel;
