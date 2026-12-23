export type DropdownOption<S = string, T = string> = {
  id: S
  label: React.ReactNode
  searchText?: string
  value?: T
}
