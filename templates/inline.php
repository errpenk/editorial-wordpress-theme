<?php
defined('ABSPATH') || exit;

// Keep these declarations between the utility and newsletter sheets.
if ($page === 'certification') : ?>
<style>
        .material-symbols-outlined {
            font-variation-settings: 'FILL' 0, 'wght' 200, 'GRAD' 0, 'opsz' 24;
        }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #131313; }
        ::-webkit-scrollbar-thumb { background: #3e4947; }
        body { background-color: #131313; cursor: default; }
        .glass-header { backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); }
        .hover-gold-glow:hover { box-shadow: 0 0 20px rgba(157, 245, 236, 0.1); }
    </style>
<?php elseif ($page === 'about-us' && !$zh) : ?>
<style>
        body {
            background-color: #000000;
            color: #e5e2e1;
            scroll-behavior: smooth;
        }
        .material-symbols-outlined {
            font-variation-settings: 'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24;
        }
        .glass-nav {
            backdrop-filter: blur(20px);
            background-color: rgba(19, 19, 19, 0.8);
        }
        .article-card:hover img {
            filter: none;
            transform: scale(1.05);
        }
        .article-card img {
            filter: none;
            transition: all 0.7s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .reveal-line {
            position: relative;
            overflow: hidden;
        }
        .reveal-line::after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 0;
            width: 100%;
            height: 1px;
            background: #9df5ec;
            transform: scaleX(0);
            transform-origin: right;
            transition: transform 0.5s ease;
        }
        .reveal-line:hover::after {
            transform: scaleX(1);
            transform-origin: left;
        }
    </style>
<?php elseif ($page === 'cooperation' && !$zh) : ?>
<style>
        body { background-color: #131313; color: #e5e2e1; }

        /* Subtle image hover desaturation to full color */
        .img-reveal { filter: grayscale(80%) contrast(1.1); transition: filter 0.8s ease; }
        .img-reveal:hover { filter: grayscale(0%) contrast(1); }

        /* Minimal Input Styles */
        .minimal-input {
            background: transparent; border: none; border-bottom: 1px solid #3e4947;
            padding: 8px 0; border-radius: 0; outline: none; transition: border-color 0.3s;
        }
        .minimal-input:focus { border-bottom-color: #e9c349; box-shadow: none; }

        /* Custom scrollbar for elegance */
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #131313; }
        ::-webkit-scrollbar-thumb { background: #353535; }
    </style>
<?php elseif ($page === 'contact' && !$zh) : ?>
<style>
        body { background-color: #000000; color: #e5e2e1; }
        .glass-panel {
            background: rgba(10, 10, 10, 0.6);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border: 0.5px solid rgba(255, 255, 255, 0.05);
        }
        .input-minimal {
            background: transparent;
            border: none;
            border-bottom: 0.5px solid rgba(233, 195, 73, 0.3); /* Gold/Secondary tint */
            color: #e5e2e1;
            padding: 12px 0;
            transition: all 0.3s ease;
        }
        .input-minimal:focus {
            outline: none;
            border-bottom-color: #81d8d0; /* Tiffany Blue / Primary Container */
            box-shadow: 0 1px 0 0 #81d8d0;
        }
        .input-label {
            position: absolute;
            top: 12px;
            left: 0;
            pointer-events: none;
            transition: 0.3s ease all;
            color: #889391; /* outline */
        }
        .input-minimal:focus ~ .input-label,
        .input-minimal:not(:placeholder-shown) ~ .input-label {
            top: -20px;
            font-size: 10px;
            color: #81d8d0;
            letter-spacing: 0.1em;
            text-transform: uppercase;
        }

        .btn-outline {
            border: 1px solid #81d8d0;
            color: #81d8d0;
            background: transparent;
            transition: all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        }
        .btn-outline:hover {
            background: #81d8d0;
            color: #00201e;
        }
    </style>
<?php elseif ($page === 'contact') : ?>
<style>
        body {
            background-color: #131313;
            color: #e5e2e1;
            -webkit-font-smoothing: antialiased;
        }
        .glass-panel {
            background: rgba(255, 255, 255, 0.03);
            backdrop-filter: blur(20px);
            border: 0.5px solid rgba(157, 245, 236, 0.1);
        }
        input:focus, textarea:focus {
            outline: none;
            border-color: #9df5ec !important;
        }
        /* Custom scrollbar for a premium feel */
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #131313; }
        ::-webkit-scrollbar-thumb { background: #3e4947; }
        ::-webkit-scrollbar-thumb:hover { background: #9df5ec; }
    </style>
<?php elseif (($page === 'recipe' || $page === 'our-vision') && !$zh) : ?>
<style>
        body { background-color: theme('colors.background'); color: theme('colors.on-background'); }
        .ghost-border { border: 0.5px solid rgba(233, 195, 73, 0.3); } /* secondary with opacity */
        .glass-panel { background: rgba(26, 26, 26, 0.4); backdrop-filter: blur(24px); border: 1px solid rgba(255, 255, 255, 0.05); }
    </style>
<?php elseif ($page === 'recipe' || $page === 'our-vision') : ?>
<style>
        body {
            background-color: #000000;
            color: #e5e2e1;
            -webkit-font-smoothing: antialiased;
        }
        .material-symbols-outlined {
            font-variation-settings: 'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24;
        }
        .glass-nav {
            background: rgba(19, 19, 19, 0.8);
            backdrop-filter: blur(20px);
        }
        .hero-gradient {
            background: linear-gradient(to bottom, transparent 0%, #000000 100%);
        }
        .reveal-on-scroll {
            opacity: 0;
            transform: translateY(30px);
            transition: all 1s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .reveal-on-scroll.active {
            opacity: 1;
            transform: translateY(0);
        }
        .line-draw {
            width: 0;
            transition: width 1.5s ease-out;
        }
        .line-draw.active {
            width: 100px;
        }
    </style>
<?php endif; ?>
