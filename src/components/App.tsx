import React from "react";
import PermissionsApp from "./PermissionsApp";
import NeutronApp from "./NeutronApp";

const App: React.FC = () => {
  const permissionOnly = new URLSearchParams(window.location.search).get("permissionOnly");
  if (permissionOnly) return <PermissionsApp />;
  return <NeutronApp />;
};

export default App;
