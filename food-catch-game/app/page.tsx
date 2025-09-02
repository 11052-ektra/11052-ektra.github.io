"use client"

import { useState, useEffect, useCallback, useRef } from "react"

interface FoodItem {
  id: number
  x: number
  y: number
  type: "healthy" | "unhealthy"
  emoji: string
  points: number
}

interface Player {
  x: number
  y: number
  velocityY: number
  isOnGround: boolean
}

const HEALTHY_FOODS = [
  { emoji: "🍎", points: 10 },
  { emoji: "🥕", points: 10 },
  { emoji: "🍌", points: 10 },
  { emoji: "🥦", points: 10 },
  { emoji: "🍊", points: 10 },
  { emoji: "🥬", points: 10 },
  { emoji: "🍇", points: 10 },
  { emoji: "🥒", points: 10 },
]

const UNHEALTHY_FOODS = [
  { emoji: "🥤", points: -5 },
  { emoji: "🍭", points: -5 },
  { emoji: "🍟", points: -5 },
  { emoji: "🍔", points: -5 },
  { emoji: "🍩", points: -5 },
  { emoji: "🍪", points: -5 },
  { emoji: "🧁", points: -5 },
  { emoji: "🍰", points: -5 },
]

const GAME_WIDTH = 800
const GAME_HEIGHT = 600
const PLAYER_SIZE = 40
const FOOD_SIZE = 30
const PLAYER_SPEED = 5
const FOOD_FALL_SPEED = 2
const TARGET_SCORE = 200
const GAME_DURATION = 60 // seconds
const JUMP_FORCE = -12
const GRAVITY = 0.8
const GROUND_Y = GAME_HEIGHT - 80
const DASH_SPEED = 40
const DASH_COOLDOWN = 1000 // 1 second in milliseconds

export default function FoodCatchGame() {
  const [gameState, setGameState] = useState<"menu" | "playing" | "gameOver">("menu")
  const [player, setPlayer] = useState<Player>({
    x: GAME_WIDTH / 2,
    y: GROUND_Y - PLAYER_SIZE,
    velocityY: 0,
    isOnGround: true,
  })
  const [foods, setFoods] = useState<FoodItem[]>([])
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(GAME_DURATION)
  const [keys, setKeys] = useState<Set<string>>(new Set())
  const [gameWon, setGameWon] = useState(false)
  const [dashCooldown, setDashCooldown] = useState(0)
  const [isDashing, setIsDashing] = useState(false)
  const [jumpPressed, setJumpPressed] = useState(false)

  const gameLoopRef = useRef<number>()
  const foodSpawnRef = useRef<number>()
  const timerRef = useRef<number>()
  const nextFoodId = useRef(0)
  const lastDashTime = useRef(0)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (["w", "a", "s", "d"].includes(key)) {
        e.preventDefault()
        setKeys((prev) => new Set(prev).add(key))
      }
    }

    const handleKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (["w", "a", "s", "d"].includes(key)) {
        e.preventDefault()
        setKeys((prev) => {
          const newKeys = new Set(prev)
          newKeys.delete(key)
          return newKeys
        })
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
    }
  }, [])

  const movePlayer = useCallback(() => {
    const currentTime = Date.now()

    setPlayer((prev) => {
      let newX = prev.x
      let newY = prev.y
      let newVelocityY = prev.velocityY
      let newIsOnGround = prev.isOnGround

      if (keys.has("a")) newX -= PLAYER_SPEED
      if (keys.has("d")) newX += PLAYER_SPEED

      if (keys.has("s") && currentTime - lastDashTime.current >= DASH_COOLDOWN) {
        const dashDirection = keys.has("a") ? -1 : keys.has("d") ? 1 : 1 // Default dash right
        newX += dashDirection * DASH_SPEED * 3 // 3x multiplier for dash distance
        lastDashTime.current = currentTime
        setIsDashing(true)
        setTimeout(() => setIsDashing(false), 200) // Visual dash effect duration
      }

      if (keys.has("w") && prev.isOnGround) {
        newVelocityY = JUMP_FORCE
        newIsOnGround = false
      }

      if (!newIsOnGround) {
        newVelocityY += GRAVITY * 0.9 // Slightly reduced gravity for smoother feel
        newY += newVelocityY

        if (newY >= GROUND_Y - PLAYER_SIZE) {
          newY = GROUND_Y - PLAYER_SIZE
          newVelocityY = 0
          newIsOnGround = true
        }
      }

      newX = Math.max(PLAYER_SIZE / 2, Math.min(GAME_WIDTH - PLAYER_SIZE / 2, newX))

      return {
        x: newX,
        y: newY,
        velocityY: newVelocityY,
        isOnGround: newIsOnGround,
      }
    })

    const timeSinceLastDash = currentTime - lastDashTime.current
    setDashCooldown(Math.max(0, DASH_COOLDOWN - timeSinceLastDash))
  }, [keys])

  const spawnFood = useCallback(() => {
    const isHealthy = Math.random() > 0.3
    const foodArray = isHealthy ? HEALTHY_FOODS : UNHEALTHY_FOODS
    const food = foodArray[Math.floor(Math.random() * foodArray.length)]

    const newFood: FoodItem = {
      id: nextFoodId.current++,
      x: Math.random() * (GAME_WIDTH - FOOD_SIZE) + FOOD_SIZE / 2,
      y: -FOOD_SIZE,
      type: isHealthy ? "healthy" : "unhealthy",
      emoji: food.emoji,
      points: food.points,
    }

    setFoods((prev) => [...prev, newFood])
  }, [])

  const updateGame = useCallback(() => {
    setFoods((prev) => {
      const updatedFoods = prev
        .map((food) => ({
          ...food,
          y: food.y + FOOD_FALL_SPEED,
        }))
        .filter((food) => food.y < GAME_HEIGHT + FOOD_SIZE)

      const remainingFoods = updatedFoods.filter((food) => {
        const dx = food.x - player.x
        const dy = food.y - player.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        if (distance < (PLAYER_SIZE + FOOD_SIZE) / 2) {
          setScore((prevScore) => {
            const newScore = prevScore + food.points
            if (newScore >= TARGET_SCORE && !gameWon) {
              setGameWon(true)
              setGameState("gameOver")
            }
            return newScore
          })
          return false
        }
        return true
      })

      return remainingFoods
    })
  }, [player, gameWon])

  useEffect(() => {
    if (gameState === "playing") {
      const gameLoop = () => {
        movePlayer()
        updateGame()
        gameLoopRef.current = requestAnimationFrame(gameLoop)
      }
      gameLoopRef.current = requestAnimationFrame(gameLoop)

      return () => {
        if (gameLoopRef.current) {
          cancelAnimationFrame(gameLoopRef.current)
        }
      }
    }
  }, [gameState, movePlayer, updateGame])

  useEffect(() => {
    if (gameState === "playing") {
      foodSpawnRef.current = window.setInterval(spawnFood, 1000)
      return () => {
        if (foodSpawnRef.current) {
          clearInterval(foodSpawnRef.current)
        }
      }
    }
  }, [gameState, spawnFood])

  useEffect(() => {
    if (gameState === "playing") {
      timerRef.current = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setGameState("gameOver")
            return 0
          }
          return prev - 1
        })
      }, 1000)

      return () => {
        if (timerRef.current) {
          clearInterval(timerRef.current)
        }
      }
    }
  }, [gameState])

  const startGame = () => {
    setGameState("playing")
    setScore(0)
    setTimeLeft(GAME_DURATION)
    setFoods([])
    setGameWon(false)
    setPlayer({ x: GAME_WIDTH / 2, y: GROUND_Y - PLAYER_SIZE, velocityY: 0, isOnGround: true })
    setDashCooldown(0)
    lastDashTime.current = 0
  }

  const resetGame = () => {
    setGameState("menu")
    setScore(0)
    setTimeLeft(GAME_DURATION)
    setFoods([])
    setGameWon(false)
    setPlayer({ x: GAME_WIDTH / 2, y: GROUND_Y - PLAYER_SIZE, velocityY: 0, isOnGround: true })
    setDashCooldown(0)
    lastDashTime.current = 0
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-400 via-blue-300 to-green-400 flex items-center justify-center p-4">
      <div className="text-center">
        {gameState === "menu" && (
          <div className="bg-white rounded-2xl p-8 shadow-2xl max-w-md mx-auto">
            <h1 className="text-4xl font-bold text-green-600 mb-4">🍎 Healthy Catch Challenge 🥕</h1>
            <p className="text-gray-700 mb-6 leading-relaxed">
              Catch healthy foods (+10 points) and avoid junk food (-5 points)!
              <br />
              Reach {TARGET_SCORE} points in {GAME_DURATION} seconds to win!
            </p>
            <div className="mb-6 text-sm text-gray-600">
              <p className="font-semibold mb-2">Controls:</p>
              <div className="grid grid-cols-2 gap-2">
                <span>W - Jump</span>
                <span>S - Dash (1s cooldown)</span>
                <span>A - Move Left</span>
                <span>D - Move Right</span>
              </div>
            </div>
            <button
              onClick={startGame}
              className="bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-8 rounded-full text-lg transition-colors"
            >
              Start Game!
            </button>
          </div>
        )}

        {gameState === "playing" && (
          <div>
            <div className="flex justify-between items-center mb-4 bg-white/90 backdrop-blur-sm rounded-lg p-4 shadow-lg max-w-2xl mx-auto">
              <div className="text-2xl font-bold text-green-600">Score: {score}</div>
              <div className="text-2xl font-bold text-blue-600">Time: {timeLeft}s</div>
              <div className="text-lg text-gray-600">Target: {TARGET_SCORE}</div>
              <div className="text-sm text-purple-600">
                <div className="flex items-center gap-2">
                  <span>Dash:</span>
                  <div className="w-12 h-3 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-500 transition-all duration-100"
                      style={{ width: `${Math.max(0, 100 - (dashCooldown / DASH_COOLDOWN) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div
              className="relative bg-gradient-to-b from-sky-400 via-sky-200 to-green-400 rounded-2xl shadow-2xl mx-auto border-4 border-green-600 overflow-hidden"
              style={{ width: GAME_WIDTH, height: GAME_HEIGHT }}
            >
              <div
                className={`absolute text-3xl transition-all duration-100 ease-out ${
                  isDashing ? "scale-125 drop-shadow-lg" : "scale-100"
                } ${!player.isOnGround ? "drop-shadow-md" : ""}`}
                style={{
                  left: player.x - PLAYER_SIZE / 2,
                  top: player.y - PLAYER_SIZE / 2,
                  width: PLAYER_SIZE,
                  height: PLAYER_SIZE,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transform: `${isDashing ? "scale(1.25)" : "scale(1)"} ${!player.isOnGround ? "rotate(-5deg)" : "rotate(0deg)"}`,
                  transition: "all 0.1s ease-out",
                }}
              >
                👦
              </div>

              {foods.map((food) => (
                <div
                  key={food.id}
                  className="absolute text-2xl transition-all duration-100 ease-out drop-shadow-sm"
                  style={{
                    left: food.x - FOOD_SIZE / 2,
                    top: food.y - FOOD_SIZE / 2,
                    width: FOOD_SIZE,
                    height: FOOD_SIZE,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: `rotate(${Math.sin(food.y * 0.02) * 5}deg)`,
                  }}
                >
                  {food.emoji}
                </div>
              ))}

              <div
                className="absolute bottom-0 w-full bg-gradient-to-t from-green-600 to-green-400"
                style={{ height: GAME_HEIGHT - GROUND_Y + 20 }}
              >
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    backgroundImage: `repeating-linear-gradient(
                    90deg,
                    transparent,
                    transparent 2px,
                    rgba(34, 197, 94, 0.3) 2px,
                    rgba(34, 197, 94, 0.3) 4px
                  )`,
                  }}
                />
              </div>
            </div>

            <div className="mt-4 text-sm text-gray-700 bg-white rounded-lg p-2 max-w-md mx-auto">
              Use A/D to move, W to jump, S to dash! Catch healthy foods and avoid junk food!
            </div>
          </div>
        )}

        {gameState === "gameOver" && (
          <div className="bg-white rounded-2xl p-8 shadow-2xl max-w-md mx-auto">
            <div className="text-6xl mb-4">{gameWon ? "🎉" : "⏰"}</div>
            <h2 className={`text-3xl font-bold mb-4 ${gameWon ? "text-green-600" : "text-red-500"}`}>
              {gameWon ? "You Win!" : "Time's Up! Try Again."}
            </h2>
            <div className="text-xl mb-6 text-gray-700">
              Final Score: <span className="font-bold text-green-600">{score}</span>
            </div>
            {gameWon && <p className="text-green-600 mb-6">Congratulations! You reached {TARGET_SCORE} points!</p>}
            <button
              onClick={resetGame}
              className="bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 px-8 rounded-full text-lg transition-colors"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
