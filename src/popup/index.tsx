import "@/styles/globals.css"

function Popup() {
  return (
    <div className="w-[320px] min-h-[400px] bg-gray-950 text-white font-sans">
      {/* Header */}
      <div className="bg-blue-600 px-4 py-3 flex items-center gap-2">
        <span className="text-xl">🛡️</span>
        <h1 className="text-lg font-bold tracking-tight">WALLO</h1>
        <span className="text-[10px] bg-white/20 px-1.5 py-0.5 rounded ml-auto">v0.1</span>
      </div>

      {/* Status */}
      <div className="p-4 space-y-3">
        <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3 flex items-center gap-2">
          <span className="text-green-400 text-lg">✓</span>
          <div>
            <p className="text-sm font-medium text-green-400">Protection Active</p>
            <p className="text-xs text-gray-400">Monitoring Base transactions</p>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-gray-800/50 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-white">0</p>
            <p className="text-[10px] text-gray-400">Threats Blocked</p>
          </div>
          <div className="bg-gray-800/50 rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-white">0</p>
            <p className="text-[10px] text-gray-400">Addresses Tagged</p>
          </div>
        </div>

        {/* Menu */}
        <div className="space-y-1">
          <button className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-gray-800/80 flex items-center gap-3 text-sm transition-colors">
            <span>🔒</span> Transaction Protection
          </button>
          <button className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-gray-800/80 flex items-center gap-3 text-sm transition-colors">
            <span>🏷️</span> Address Tagging
          </button>
          <button className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-gray-800/80 flex items-center gap-3 text-sm transition-colors">
            <span>🔍</span> Contract Scanner
          </button>
          <button className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-gray-800/80 flex items-center gap-3 text-sm transition-colors">
            <span>⚙️</span> Settings
          </button>
        </div>
      </div>
    </div>
  )
}

export default Popup
