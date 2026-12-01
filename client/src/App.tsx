import { Route, Routes, useLocation } from "react-router-dom";
import HomePage from "./pages/HomePage";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import "./globals.css";
import LenisScroll from "./components/LenisScroll";
import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "react-hot-toast";

// Route-level code splitting: these pages load only when visited
const Generate = lazy(() => import("./pages/Generate"));
const MyGeneration = lazy(() => import("./pages/MyGeneration"));
const YtPreview = lazy(() => import("./pages/YtPreview"));
const Login = lazy(() => import("./components/Login"));

export default function App() {

    const {pathname} = useLocation()
    useEffect(()=>{
        window.scrollTo(0,0)
    },[pathname])

    
    return (
        <>
            <Toaster/>
            <LenisScroll />
            <Navbar />
            <Suspense fallback={<div className="min-h-screen" />}>
            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/generate" element={<Generate />} />
                <Route path="/generate/:id" element={<Generate />} />
                <Route path="/my-generation" element={<MyGeneration />} />
                <Route path="/preview" element={<YtPreview />} />
                <Route path="/login" element={<Login />} />
            </Routes>
            </Suspense>
            <Footer />
        </>
    );
}