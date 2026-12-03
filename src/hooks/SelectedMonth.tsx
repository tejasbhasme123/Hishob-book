import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import { getCurrentMonthKey, isValidMonthKey } from '../utils/date';

const MonthContext = createContext<{ selectedMonth: string; setSelectedMonth: (month: string) => void } | null>(null);

export function SelectedMonthProvider({ children }: PropsWithChildren) {
  const [selectedMonth, setMonth] = useState(getCurrentMonthKey);
  function setSelectedMonth(month: string) {
    if (isValidMonthKey(month)) setMonth(month);
  }
  return <MonthContext.Provider value={{ selectedMonth, setSelectedMonth }}>{children}</MonthContext.Provider>;
}

export function useSelectedMonth() {
  const value = useContext(MonthContext);
  if (!value) throw new Error('SelectedMonthProvider is required.');
  return value;
}