/**
 * @file Toast.tsx
 * @description Thin wrapper around `react-toastify` providing styled
 * `Toast.Success()` and `Toast.Error()` notifications across the app.
 */

import type { ReactNode } from "react";
import { AiFillCloseCircle } from "react-icons/ai";
import { FaCheckCircle } from "react-icons/fa";
import { MdClose } from "react-icons/md";
import { Slide, toast, type ToastContentProps } from "react-toastify";

const toastOptions = {
  position: "bottom-left" as const,
  hideProgressBar: true,
  closeOnClick: false,
  pauseOnHover: true,
  draggable: true,
  progress: undefined,
  theme: "light",

  transition: Slide,
};

type ToastData = {
  title: string;
  description?: string;
};

function isToastDataType(content: unknown): content is ToastData {
  return (
    content !== null &&
    typeof content === "object" &&
    "title" in content &&
    ("description" in content || !("description" in content))
  );
}

const Toast = {
  Error: (content: ToastData | ReactNode) => {
    if (isToastDataType(content)) {
      // toast.success(msg, { ...toastOptions, autoClose: 2000 });
      toast(
        ({ closeToast }) => (
          <ToastComponent
            type="Error"
            content={content}
            closeToast={closeToast}
          />
        ),
        {
          ...toastOptions,
          autoClose: 2000,
          closeButton: false,
        },
      );
    } else {
      toast(content, { ...toastOptions, autoClose: 2000 });
    }
  },

  Success: (content: ToastData | ReactNode) => {
    if (isToastDataType(content)) {
      // toast.success(msg, { ...toastOptions, autoClose: 2000 });
      toast(
        ({ closeToast }) => (
          <ToastComponent
            type="Success"
            content={content}
            closeToast={closeToast}
          />
        ),
        {
          ...toastOptions,
          autoClose: 2000,
          closeButton: false,
        },
      );
    } else {
      toast(content, { ...toastOptions, autoClose: 2000 });
    }
  },
};

type CustomToastComponentProps = {
  content: ToastData;
  type: "Success" | "Error";
} & Pick<ToastContentProps, "closeToast">;

const ToastComponent = ({
  closeToast,
  content,
  type,
}: CustomToastComponentProps) => {
  const toastTypes = {
    Success: {
      icon: <FaCheckCircle size={20} color="#45987C" />,
    },
    Error: {
      icon: <AiFillCloseCircle size={20} color="#C95256" />,
    },
  };

  const icon = (type === "Success" ? toastTypes.Success : toastTypes.Error)
    .icon;

  return (
    <div className="w-full flex flex-row ">
      {/* icon */}
      <div className="w-10 flex flex-row justify-center items-start">
        {icon}
      </div>
      {/* content */}
      <div className="pl-2 w-80 flex flex-col justify-start items-start">
        {/* title */}
        <div className="text-sm font-normal text-black">{content.title}</div>
        {/* description */}
        {content.description && (
          <div className="pt-2 text-sm font-normal text-gray-600">
            {content.description}
          </div>
        )}
      </div>
      {/* close */}
      <div
        className="w-10 flex flex-row justify-center items-center cursor-pointer"
        onClick={() => closeToast()}
      >
        <MdClose size={20} color="#8E8C8F" />
      </div>
    </div>
  );
};

export default Toast;
