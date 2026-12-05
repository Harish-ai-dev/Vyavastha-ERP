"use client";
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

interface CustomDatePickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (date: string) => void;
    currentDate: string; // YYYY-MM-DD
    title?: string;
}

export function CustomDatePickerModal({ isOpen, onClose, onSelect, currentDate, title = "Select Date" }: CustomDatePickerModalProps) {
    const [viewDate, setViewDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());

    useEffect(() => {
        if (isOpen) {
            const d = currentDate ? new Date(currentDate) : new Date();
            setViewDate(new Date(d.getFullYear(), d.getMonth(), 1));
            setSelectedDate(d);
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen, currentDate]);

    if (!isOpen) return null;

    const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
    const firstDayOfMonth = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1).getDay();
    
    const days = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
        days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
        days.push(new Date(viewDate.getFullYear(), viewDate.getMonth(), i));
    }

    const nextMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
    const prevMonth = () => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
    const handleToday = () => {
        const today = new Date();
        onSelect(today.toISOString().split('T')[0]);
        onClose();
    };

    const handleSelect = (d: Date) => {
        // Adjust for local timezone offset when getting YYYY-MM-DD
        const offset = d.getTimezoneOffset() * 60000;
        const localDate = new Date(d.getTime() - offset);
        onSelect(localDate.toISOString().split('T')[0]);
        onClose();
    };

    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    return createPortal(
        <div className="fixed inset-0 bg-background/80 dark:bg-slate-950/80 backdrop-blur-xl flex flex-col z-[99999] animate-fade-in items-center justify-center text-foreground p-4">
            
            <div className="w-full max-w-md bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col">
                
                {/* Header */}
                <div className="px-6 py-5 border-b border-border flex justify-between items-center bg-primary/10">
                    <div className="flex items-center gap-2.5">
                        <CalendarIcon size={22} className="text-primary" />
                        <h3 className="m-0 text-lg font-extrabold text-primary tracking-wide uppercase">
                            {title}
                        </h3>
                    </div>
                    <button 
                        onClick={onClose} 
                        className="bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl p-2 cursor-pointer text-rose-600 dark:text-rose-400 flex items-center transition-colors"
                    >
                        <X size={18}/>
                    </button>
                </div>

                {/* Controls */}
                <div className="px-6 pt-5 pb-3 flex justify-between items-center">
                    <button 
                        onClick={prevMonth} 
                        className="bg-muted hover:bg-muted/80 border border-border rounded-xl p-2 cursor-pointer text-foreground transition-colors"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <div className="text-xl font-extrabold text-foreground tracking-wide">
                        {monthNames[viewDate.getMonth()]} <span className="text-primary">{viewDate.getFullYear()}</span>
                    </div>
                    <button 
                        onClick={nextMonth} 
                        className="bg-muted hover:bg-muted/80 border border-border rounded-xl p-2 cursor-pointer text-foreground transition-colors"
                    >
                        <ChevronRight size={20} />
                    </button>
                </div>

                {/* Calendar Grid */}
                <div className="px-6 pb-6 pt-2">
                    <div className="grid grid-cols-7 gap-2 mb-3">
                        {dayNames.map(d => (
                            <div key={d} className="text-center text-xs font-bold text-muted-foreground uppercase">{d}</div>
                        ))}
                    </div>
                    <div className="grid grid-cols-7 gap-2">
                        {days.map((d, i) => {
                            if (!d) return <div key={`empty-${i}`} />;
                            
                            const isSelected = selectedDate.getDate() === d.getDate() && selectedDate.getMonth() === d.getMonth() && selectedDate.getFullYear() === d.getFullYear();
                            const isToday = new Date().getDate() === d.getDate() && new Date().getMonth() === d.getMonth() && new Date().getFullYear() === d.getFullYear();

                            return (
                                <button 
                                    key={d.toISOString()}
                                    onClick={() => handleSelect(d)}
                                    className={`aspect-square rounded-xl text-sm flex items-center justify-center transition-all cursor-pointer ${
                                        isSelected 
                                            ? 'bg-primary text-primary-foreground font-extrabold shadow-sm' 
                                            : isToday 
                                            ? 'border-2 border-primary text-primary font-bold bg-primary/10' 
                                            : 'bg-muted/40 hover:bg-muted text-foreground border border-border font-medium'
                                    }`}
                                >
                                    {d.getDate()}
                                </button>
                            );
                        })}
                    </div>

                    <button 
                        onClick={handleToday}
                        className="mt-5 w-full bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded-xl py-3 text-primary text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                        Select Today
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
