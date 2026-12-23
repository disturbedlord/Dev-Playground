/**
 * @file App.tsx
 * @description Root React component wrapping the Flow canvas in ReactFlowProvider
 * and mounting the global react-toastify ToastContainer.
 */

import { ReactFlowProvider } from "@xyflow/react";
import "./App.css";

import Flow from "./Components/Flow";
import { Slide, ToastContainer } from "react-toastify";

/** Root application component. */
export default function App() {

  return (
    <ReactFlowProvider>
      {" "}
      <Flow />
      <ToastContainer
        position="bottom-left"
        autoClose={5000}
        hideProgressBar
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        pauseOnHover
        theme="light"
        transition={Slide}
      />{" "}
    </ReactFlowProvider>
  );
}
