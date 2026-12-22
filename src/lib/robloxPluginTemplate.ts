export function buildRobloxPluginLua(baseUrl: string): string {
  const safeBase = baseUrl.replace(/\/+$/, '');
  return `--[[
  PortXGPT Studio Bridge Plugin (for Roblox Studio)
  1. Save this file as "PortXGPT_Bridge.lua" inside your Roblox Studio Plugins folder:
     - Windows: %LOCALAPPDATA%\\Roblox\\Plugins
     - Mac: ~/Documents/Roblox/Plugins
  2. In Roblox Studio: Home > Game Settings > Security > turn ON "Allow HTTP Requests"
  3. Restart Roblox Studio, click the "PortXGPT" toolbar button, paste your Connection Code, and click Connect!
]]

local HttpService = game:GetService("HttpService")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local SERVER_URL = "${safeBase}"
local POLL_INTERVAL = 2.5

-- Toolbar + Dock Widget
local toolbar = plugin:CreateToolbar("PortXGPT")
local toggleBtn = toolbar:CreateButton(
	"PortXGPT",
	"Connect to PortXGPT AI Scripter",
	"rbxassetid://6031280882"
)

local widgetInfo = DockWidgetPluginGuiInfo.new(
	Enum.InitialDockState.Right,
	false,
	false,
	320,
	360,
	260,
	260
)

local widget = plugin:CreateDockWidgetPluginGui("PortXGPT_StudioBridge", widgetInfo)
widget.Title = "PortXGPT Studio Bridge"

-- Modern dark purple-blue UI
local root = Instance.new("Frame")
root.Size = UDim2.fromScale(1, 1)
root.BackgroundColor3 = Color3.fromRGB(9, 11, 20)
root.BorderSizePixel = 0
root.Parent = widget

local padding = Instance.new("UIPadding")
padding.PaddingTop = UDim.new(0, 14)
padding.PaddingBottom = UDim.new(0, 14)
padding.PaddingLeft = UDim.new(0, 14)
padding.PaddingRight = UDim.new(0, 14)
padding.Parent = root

local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 10)
layout.SortOrder = Enum.SortOrder.LayoutOrder
layout.Parent = root

local title = Instance.new("TextLabel")
title.LayoutOrder = 1
title.Size = UDim2.new(1, 0, 0, 24)
title.BackgroundTransparency = 1
title.Font = Enum.Font.GothamBold
title.Text = "PortXGPT Studio Bridge"
title.TextColor3 = Color3.fromRGB(240, 244, 255)
title.TextSize = 16
title.TextXAlignment = Enum.TextXAlignment.Left
title.Parent = root

local subtitle = Instance.new("TextLabel")
subtitle.LayoutOrder = 2
subtitle.Size = UDim2.new(1, 0, 0, 32)
subtitle.BackgroundTransparency = 1
subtitle.Font = Enum.Font.Gotham
subtitle.Text = "Paste your Connection Code from PortXGPT to auto-insert scripts straight into Studio."
subtitle.TextWrapped = true
subtitle.TextColor3 = Color3.fromRGB(150, 162, 196)
subtitle.TextSize = 12
subtitle.TextXAlignment = Enum.TextXAlignment.Left
subtitle.Parent = root

local tokenBox = Instance.new("TextBox")
tokenBox.LayoutOrder = 3
tokenBox.Size = UDim2.new(1, 0, 0, 36)
tokenBox.BackgroundColor3 = Color3.fromRGB(17, 22, 41)
tokenBox.BorderSizePixel = 0
tokenBox.ClearTextOnFocus = false
tokenBox.Font = Enum.Font.Code
tokenBox.PlaceholderText = "pxg_..."
tokenBox.PlaceholderColor3 = Color3.fromRGB(98, 111, 148)
tokenBox.Text = plugin:GetSetting("PortXGPT_Token") or ""
tokenBox.TextColor3 = Color3.fromRGB(235, 240, 255)
tokenBox.TextSize = 12
tokenBox.Parent = root

local tokenCorner = Instance.new("UICorner")
tokenCorner.CornerRadius = UDim.new(0, 8)
tokenCorner.Parent = tokenBox

local tokenStroke = Instance.new("UIStroke")
tokenStroke.Color = Color3.fromRGB(48, 58, 96)
tokenStroke.Thickness = 1
tokenStroke.Parent = tokenBox

local connectBtn = Instance.new("TextButton")
connectBtn.LayoutOrder = 4
connectBtn.Size = UDim2.new(1, 0, 0, 36)
connectBtn.BackgroundColor3 = Color3.fromRGB(109, 40, 217)
connectBtn.BorderSizePixel = 0
connectBtn.Font = Enum.Font.GothamSemibold
connectBtn.Text = "Connect"
connectBtn.TextColor3 = Color3.fromRGB(255, 255, 255)
connectBtn.TextSize = 13
connectBtn.Parent = root

local btnCorner = Instance.new("UICorner")
btnCorner.CornerRadius = UDim.new(0, 8)
btnCorner.Parent = connectBtn

local btnGrad = Instance.new("UIGradient")
btnGrad.Color = ColorSequence.new(Color3.fromRGB(109, 40, 217), Color3.fromRGB(37, 99, 235))
btnGrad.Parent = connectBtn

local statusLabel = Instance.new("TextLabel")
statusLabel.LayoutOrder = 5
statusLabel.Size = UDim2.new(1, 0, 0, 20)
statusLabel.BackgroundTransparency = 1
statusLabel.Font = Enum.Font.GothamMedium
statusLabel.Text = "Status: Disconnected"
statusLabel.TextColor3 = Color3.fromRGB(156, 168, 200)
statusLabel.TextSize = 12
statusLabel.TextXAlignment = Enum.TextXAlignment.Left
statusLabel.Parent = root

local logBox = Instance.new("TextLabel")
logBox.LayoutOrder = 6
logBox.Size = UDim2.new(1, 0, 1, -190)
logBox.BackgroundColor3 = Color3.fromRGB(13, 17, 32)
logBox.BorderSizePixel = 0
logBox.Font = Enum.Font.Code
logBox.Text = "Ready. Waiting to connect..."
logBox.TextColor3 = Color3.fromRGB(178, 190, 224)
logBox.TextSize = 11
logBox.TextWrapped = true
logBox.TextXAlignment = Enum.TextXAlignment.Left
logBox.TextYAlignment = Enum.TextYAlignment.Top
logBox.Parent = root

local logPad = Instance.new("UIPadding")
logPad.PaddingTop = UDim.new(0, 8)
logPad.PaddingBottom = UDim.new(0, 8)
logPad.PaddingLeft = UDim.new(0, 8)
logPad.PaddingRight = UDim.new(0, 8)
logPad.Parent = logBox

local logCorner = Instance.new("UICorner")
logCorner.CornerRadius = UDim.new(0, 8)
logCorner.Parent = logBox

local logLines = {}
local function addLog(msg)
	table.insert(logLines, 1, "[" .. os.date("%H:%M:%S") .. "] " .. msg)
	if #logLines > 8 then
		table.remove(logLines)
	end
	logBox.Text = table.concat(logLines, "\\n")
end

local function resolveTargetParent(serviceName)
	if serviceName == "StarterPlayerScripts" then
		local sp = game:GetService("StarterPlayer")
		return sp:FindFirstChildOfClass("StarterPlayerScripts") or sp
	elseif serviceName == "StarterCharacterScripts" then
		local sp = game:GetService("StarterPlayer")
		return sp:FindFirstChildOfClass("StarterCharacterScripts") or sp
	end
	local ok, svc = pcall(function()
		return game:GetService(serviceName)
	end)
	if ok and svc then
		return svc
	end
	return game:GetService("ServerScriptService")
end

local function insertScript(item)
	local className = item.scriptType
	if className ~= "Script" and className ~= "LocalScript" and className ~= "ModuleScript" then
		className = "Script"
	end
	local parent = resolveTargetParent(item.targetService or "ServerScriptService")
	local name = tostring(item.name or "PortXScript")

	ChangeHistoryService:SetWaypoint("Before PortXGPT Insert")
	local existing = parent:FindFirstChild(name)
	local instance
	if existing and existing.ClassName == className then
		instance = existing
	else
		instance = Instance.new(className)
		instance.Name = name
		instance.Parent = parent
	end
	instance.Source = tostring(item.source or "")
	ChangeHistoryService:SetWaypoint("After PortXGPT Insert")
	addLog("Inserted " .. className .. " '" .. name .. "' into " .. parent.Name)
end

local connected = false
local loopToken = 0

local function startPolling(token)
	loopToken = loopToken + 1
	local myLoop = loopToken
	connected = true
	connectBtn.Text = "Disconnect"
	statusLabel.Text = "Status: Connected"
	statusLabel.TextColor3 = Color3.fromRGB(110, 231, 183)
	addLog("Connected to PortXGPT!")

	task.spawn(function()
		while connected and loopToken == myLoop do
			local ok, resp = pcall(function()
				return HttpService:RequestAsync({
					Url = SERVER_URL .. "/api/roblox/pull",
					Method = "GET",
					Headers = {
						["Authorization"] = "Bearer " .. token,
					},
				})
			end)

			if ok and resp then
				if resp.StatusCode == 200 then
					local parsedOk, data = pcall(function()
						return HttpService:JSONDecode(resp.Body)
					end)
					if parsedOk and data and type(data.scripts) == "table" then
						for _, item in ipairs(data.scripts) do
							insertScript(item)
						end
					end
				elseif resp.StatusCode == 401 then
					connected = false
					connectBtn.Text = "Connect"
					statusLabel.Text = "Status: Invalid or expired code"
					statusLabel.TextColor3 = Color3.fromRGB(252, 165, 165)
					addLog("Token rejected. Generate a new code in PortXGPT.")
					break
				end
			else
				statusLabel.Text = "Status: Check HTTP Requests setting"
				statusLabel.TextColor3 = Color3.fromRGB(253, 224, 71)
			end
			task.wait(POLL_INTERVAL)
		end
	end)
end

connectBtn.MouseButton1Click:Connect(function()
	if connected then
		connected = false
		loopToken = loopToken + 1
		connectBtn.Text = "Connect"
		statusLabel.Text = "Status: Disconnected"
		statusLabel.TextColor3 = Color3.fromRGB(156, 168, 200)
		addLog("Disconnected.")
		return
	end
	local token = string.gsub(tokenBox.Text or "", "%s+", "")
	if #token < 10 then
		statusLabel.Text = "Status: Paste a valid code first"
		statusLabel.TextColor3 = Color3.fromRGB(252, 165, 165)
		return
	end
	plugin:SetSetting("PortXGPT_Token", token)
	startPolling(token)
end)

toggleBtn.Click:Connect(function()
	widget.Enabled = not widget.Enabled
end)
`;
}
