"use client";

import { use } from "react";
import { Editor } from "./editor";
import { Room } from "./room"
import { Toolbar } from "./toolbar"; 

interface DocumentIdPageProps {
  params: Promise<{ documentId: Id<"documents"> }>;
}

export default function DocumentIdPage({ params }: DocumentIdPageProps) {
  const unwrappedParams = use(params);
  
  const document = useQuery(api.documents.getById, {
    documentId: unwrappedParams.documentId as Id<"documents">,
  });

  if (document === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-500 animate-pulse">Loading document...</p>
      </div>
    );
  }

  if (document === null) {
    return <div>Document not found</div>;
  }

  return ( 
    // Pass the resolved documentId to the Room
    <Room roomId={unwrappedParams.documentId}>
      <div className="min-h-screen bg-[#F9FBFD]">
        <div className="flex flex-col px-4 pt-2 gap-y-2 fixed top-0 left-0 right-0 z-10 bg-[#fafbfd] print:hidden">
           <Toolbar />
        </div>
        
        <div className="pt-[114px] print:pt-0">
          <Editor /> 
        </div>
      </div>
    </Room>
  );
}